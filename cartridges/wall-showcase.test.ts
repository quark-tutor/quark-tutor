import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

import {
  collectWallSpeakableLines,
  injectMediaOriginCsp,
  STRICT_CSP,
  WALL_CARTRIDGES,
  type CartridgeMedia,
} from "./wall-cartridges";
import { GET as sayGet } from "@/app/api/speech/say/route";
import { speechCacheKey, TUTOR_VOICE, WALL_AUDIO_DIR } from "@/kernel/speech/google-cloud";
import { splitIntoPhrases } from "@/kernel/speech/pronunciation";

const PUBLIC_DIR = join(process.cwd(), "public");
const HAWAIIAN_RE = /[ʻāēīōūĀĒĪŌŪ]|\b(pahoehoe|kilauea|kawaihae|kalo|uala|hilo|hokupaa|honolua)\b/i;

describe("Wonder Wall preview showcase — public-domain media, CSP lock, and pre-baked Sulafat audio", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("gives every Inquiry tile (and Look's related branch) a real local public-domain image with attribution and zero external URLs", () => {
    const mediaItems: { label: string; media: CartridgeMedia }[] = [];

    for (const c of WALL_CARTRIDGES) {
      if (c.id === "boat") continue;
      expect(c.unit, `${c.id} must have an InquiryUnit`).toBeDefined();
      expect(c.unit?.media, `${c.id} must carry public-domain media`).toBeDefined();
      mediaItems.push({ label: c.id, media: c.unit!.media! });
      if (c.unit?.relatedUnit) {
        expect(c.unit.relatedUnit.media, `${c.id} relatedUnit must carry media`).toBeDefined();
        mediaItems.push({ label: `${c.id}.related`, media: c.unit.relatedUnit.media! });
      }
      // Never embed third-party image URLs in the Cartridge HTML
      expect(c.srcDoc).not.toMatch(/https?:\/\//i);
    }

    expect(mediaItems).toHaveLength(6);

    for (const { label, media } of mediaItems) {
      expect(media.src, `${label} media.src must be under /wall-media/`).toMatch(/^\/wall-media\/[a-z0-9-]+\.(webp|jpg|jpeg)$/);
      expect(media.alt.trim().length, `${label} alt`).toBeGreaterThan(15);
      expect(media.caption.trim().length, `${label} caption`).toBeGreaterThan(5);
      expect(media.source.trim().length, `${label} source`).toBeGreaterThan(5);
      expect(media.license.trim().length, `${label} license`).toBeGreaterThan(3);

      const diskPath = join(PUBLIC_DIR, media.src.replace(/^\//, ""));
      expect(existsSync(diskPath), `${label} file must exist at ${diskPath}`).toBe(true);
      const size = statSync(diskPath).size;
      expect(size, `${label} image size`).toBeGreaterThan(10_000);
      expect(size, `${label} image size should stay lean`).toBeLessThanOrEqual(300_000);
    }
  });

  it("uses clean English across all 6 showcase tiles and aligns every Inquiry phrase 1-to-1 with Read-Along segmentation", () => {
    for (const c of WALL_CARTRIDGES) {
      expect(c.tagline).not.toMatch(HAWAIIAN_RE);
      expect(c.srcDoc).not.toMatch(HAWAIIAN_RE);
      if (!c.unit) continue;
      for (const layer of [...c.unit.layers, ...(c.unit.relatedUnit?.layers ?? [])]) {
        const joined = `${layer.phrases.join(" ")} ${layer.question}`;
        expect(joined).not.toMatch(HAWAIIAN_RE);
        const segmented = splitIntoPhrases(joined);
        expect(segmented.length, `${c.id} "${layer.title}" Read-Along phrase alignment`).toBe(layer.phrases.length + 1);
      }
    }
  });

  it("injects only a validated single origin into iframe CSP img-src while keeping connect-src none locked", () => {
    const sample = WALL_CARTRIDGES[0].srcDoc;
    expect(sample).toContain(STRICT_CSP);

    const injected = injectMediaOriginCsp(sample, "https://quarktutor.org");
    expect(injected).toContain("img-src https://quarktutor.org data:;");
    expect(injected).toContain("connect-src 'none';");
    expect(injected).toContain("default-src 'none';");
    expect(injected).not.toContain("allow-same-origin");

    // Malformed, wildcard, or injection attempts stay locked to `img-src data:;`
    for (const bad of ["*", "https:", "https://quarktutor.org/path", "https://evil.test; connect-src *", ""]) {
      expect(injectMediaOriginCsp(sample, bad)).toContain("img-src data:;");
    }
  });

  it("serves every speakable showcase line (42/42) from public/wall-audio/ with 200 X-Speech-Cache: HIT in production at $0 cost", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS", "");
    vi.stubEnv("GOOGLE_CREDENTIALS_JSON", "");

    const speakable = collectWallSpeakableLines();
    expect(speakable).toHaveLength(42);

    for (const item of speakable) {
      const hash = speechCacheKey(TUTOR_VOICE, item.text, false);
      const mp3Path = join(WALL_AUDIO_DIR, `${hash}.mp3`);
      expect(existsSync(mp3Path), `Missing pre-baked MP3 for ${item.label}: ${mp3Path}`).toBe(true);
      const raw = readFileSync(mp3Path);
      expect(raw.byteLength, `MP3 too small for ${item.label}`).toBeGreaterThan(1_000);

      // Default request (ipa=1) AND explicit ipa=0 must both hit the exact same static MP3 at $0 in production
      for (const ipaParam of ["1", "0"]) {
        const req = new NextRequest(
          `https://quarktutor.org/api/speech/say?text=${encodeURIComponent(item.text)}&ipa=${ipaParam}`,
        );
        const res = await sayGet(req);
        expect(res.status, `${item.label} (ipa=${ipaParam}) status`).toBe(200);
        expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
        expect(res.headers.get("X-Speech-Cache")).toBe("HIT");
      }
    }
  });
});
