import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { collectWallSpeakableLines } from "@/cartridges/wall-cartridges";

vi.mock("server-only", () => ({}));

import { checkLiveCloudSpeechGuard, isLiveCloudSpeechAllowed } from "./cost-guard";

const googleMocks = vi.hoisted(() => ({
  hasGoogleCredentials: vi.fn<() => boolean>(),
  synthesizePhraseMp3: vi.fn(),
  transcribeGoogleChirp3: vi.fn(),
}));

const groqMocks = vi.hoisted(() => ({
  hasGroqCredentials: vi.fn<() => boolean>(),
  transcribeWhisperTurbo: vi.fn(),
}));

vi.mock("@/kernel/speech/google-cloud", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/kernel/speech/google-cloud")>()),
  ...googleMocks,
  CACHE_DIR: "no-such-folder", // this machine's own clips stay out of the test
}));
vi.mock("@/kernel/speech/whisper-cloud", () => groqMocks);

import { GET as sayGet } from "@/app/api/speech/say/route";
import { POST as hearPost } from "@/app/api/speech/hear/route";
import { GET as statusGet } from "@/app/api/speech/status/route";

const ALLOWED_PHRASE =
  "On Hawaiʻi Island, smooth pāhoehoe and rough ʻaʻā flow down from Kīlauea toward Kapoho.";

function makePcmClip(seconds = 1): Uint8Array {
  return new Uint8Array(Math.floor(16_000 * 2 * seconds));
}

describe("Production cloud-speech cost guard", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAllowFlag = process.env.QUARK_ALLOW_PUBLIC_CLOUD_SPEECH;

  beforeEach(() => {
    vi.clearAllMocks();
    googleMocks.hasGoogleCredentials.mockReturnValue(true);
    for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "R2_ACCOUNT_ID"]) vi.stubEnv(name, "");
    googleMocks.synthesizePhraseMp3.mockResolvedValue({
      mp3: new Uint8Array([1, 2, 3]),
      cacheHit: false,
      hash: "abc123",
      replacements: [],
      billedChars: 0,
    });
    googleMocks.transcribeGoogleChirp3.mockResolvedValue("lava");
    groqMocks.hasGroqCredentials.mockReturnValue(true);
    groqMocks.transcribeWhisperTurbo.mockResolvedValue("lava");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    if (originalNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
    }
    if (originalAllowFlag === undefined) {
      delete process.env.QUARK_ALLOW_PUBLIC_CLOUD_SPEECH;
    } else {
      process.env.QUARK_ALLOW_PUBLIC_CLOUD_SPEECH = originalAllowFlag;
    }
  });

  it("allows live cloud speech in development/test and refuses in production unless explicitly set to 1", () => {
    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "development" })).toBe(true);
    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "test" })).toBe(true);
    expect(isLiveCloudSpeechAllowed({})).toBe(true);

    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "production", QUARK_ALLOW_PUBLIC_CLOUD_SPEECH: "0" })).toBe(false);
    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "production", QUARK_ALLOW_PUBLIC_CLOUD_SPEECH: "true" })).toBe(false);
    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "production", QUARK_ALLOW_PUBLIC_CLOUD_SPEECH: "1" })).toBe(true);
    expect(isLiveCloudSpeechAllowed({ NODE_ENV: "production", QUARK_ALLOW_PUBLIC_CLOUD_SPEECH: " 1 " })).toBe(true);

    const blocked = checkLiveCloudSpeechGuard({ NODE_ENV: "production" });
    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe("PUBLIC_CLOUD_SPEECH_PAUSED");
    expect(blocked.reason).toMatch(/paused/i);
  });

  it("blocks uncached /api/speech/say in production with 503 and never invokes Google TTS", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");

    const req = new NextRequest(`http://localhost:3000/api/speech/say?text=${encodeURIComponent(ALLOWED_PHRASE)}`);
    const res = await sayGet(req);
    const body = (await res.json()) as { code?: string; error?: string };

    expect(res.status).toBe(503);
    expect(body.code).toBe("PUBLIC_CLOUD_SPEECH_PAUSED");
    expect(googleMocks.synthesizePhraseMp3).not.toHaveBeenCalled();
  });

  it("still serves already-cached MP3s on /api/speech/say in production at $0 cost", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");

    const shipped = collectWallSpeakableLines()[0].text; // one of the 42 clips in public/wall-audio
    const req = new NextRequest(`http://localhost:3000/api/speech/say?text=${encodeURIComponent(shipped)}`);
    const res = await sayGet(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(res.headers.get("X-Speech-Cache")).toBe("HIT");
    expect(res.headers.get("X-Speech-Cache-Source")).toBe("static");
    expect(googleMocks.synthesizePhraseMp3).not.toHaveBeenCalled();
  });

  it("allows uncached /api/speech/say in production when QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1 and in development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "1");

    const prodReq = new NextRequest(`http://localhost:3000/api/speech/say?text=${encodeURIComponent(ALLOWED_PHRASE)}`);
    const prodRes = await sayGet(prodReq);
    expect(prodRes.status).toBe(200);
    expect(googleMocks.synthesizePhraseMp3).toHaveBeenCalledTimes(1);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");
    const devReq = new NextRequest(`http://localhost:3000/api/speech/say?text=${encodeURIComponent(ALLOWED_PHRASE)}`);
    const devRes = await sayGet(devReq);
    expect(devRes.status).toBe(200);
    expect(googleMocks.synthesizePhraseMp3).toHaveBeenCalledTimes(2);
  });

  it("blocks /api/speech/hear for both Groq and Google Chirp 3 in production unless explicitly opted in", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");

    const groqReq = new NextRequest("http://localhost:3000/api/speech/hear?provider=whisper-turbo", {
      method: "POST",
      body: Buffer.from(makePcmClip(1)),
    });
    const groqRes = await hearPost(groqReq);
    expect(groqRes.status).toBe(503);
    expect(groqMocks.transcribeWhisperTurbo).not.toHaveBeenCalled();

    const chirpReq = new NextRequest("http://localhost:3000/api/speech/hear?provider=google-chirp3", {
      method: "POST",
      body: Buffer.from(makePcmClip(1)),
    });
    const chirpRes = await hearPost(chirpReq);
    expect(chirpRes.status).toBe(503);
    expect(googleMocks.transcribeGoogleChirp3).not.toHaveBeenCalled();
  });

  it("allows /api/speech/hear in development and when QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1 in production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");

    const devReq = new NextRequest("http://localhost:3000/api/speech/hear?provider=whisper-turbo", {
      method: "POST",
      body: Buffer.from(makePcmClip(1)),
    });
    const devRes = await hearPost(devReq);
    expect(devRes.status).toBe(200);
    expect(groqMocks.transcribeWhisperTurbo).toHaveBeenCalledTimes(1);

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "1");

    const prodReq = new NextRequest("http://localhost:3000/api/speech/hear?provider=google-chirp3", {
      method: "POST",
      body: Buffer.from(makePcmClip(1)),
    });
    const prodRes = await hearPost(prodReq);
    expect(prodRes.status).toBe(200);
    expect(googleMocks.transcribeGoogleChirp3).toHaveBeenCalledTimes(1);
  });

  it("gates /api/speech/status cloud flags in production while keeping dev unchanged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");
    const prodStatus = (await (await statusGet()).json()) as {
      cloudSpeechAllowed: boolean;
      googleConfigured: boolean;
      groqConfigured: boolean;
    };
    expect(prodStatus.cloudSpeechAllowed).toBe(false);
    expect(prodStatus.googleConfigured).toBe(false);
    expect(prodStatus.groqConfigured).toBe(false);

    vi.stubEnv("NODE_ENV", "development");
    const devStatus = (await (await statusGet()).json()) as {
      cloudSpeechAllowed: boolean;
      googleConfigured: boolean;
      groqConfigured: boolean;
    };
    expect(devStatus.cloudSpeechAllowed).toBe(true);
    expect(devStatus.googleConfigured).toBe(true);
    expect(devStatus.groqConfigured).toBe(true);
  });
});
