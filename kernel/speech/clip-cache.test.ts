import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

// Google, R2 and Postgres are all stand-ins here; the disk is a folder of this test's own.
const disk = vi.hoisted(() => ({ dir: "" }));
const google = vi.hoisted(() => ({ synthesize: vi.fn(), configured: vi.fn(() => true) }));
vi.mock("@/kernel/speech/google-cloud", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/kernel/speech/google-cloud")>()),
  get CACHE_DIR() {
    return disk.dir;
  },
  hasGoogleCredentials: google.configured,
  synthesizePhraseMp3: google.synthesize,
}));
const bucket = vi.hoisted(() => ({ objects: new Map<string, { body: Uint8Array; options: unknown }>(), failing: false, reads: 0 }));
vi.mock("@/kernel/storage/r2", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/kernel/storage/r2")>()),
  getR2Object: async (key: string) => {
    bucket.reads += 1;
    if (bucket.failing) throw new Error("R2 is out of reach");
    const object = bucket.objects.get(key);
    return object ? { body: object.body, contentType: "audio/mpeg", contentLength: object.body.byteLength, etag: null } : null;
  },
  putR2Object: async (key: string, body: Uint8Array, options: unknown) => {
    if (bucket.failing) throw new Error("R2 is out of reach");
    bucket.objects.set(key, { body, options });
    return { etag: null };
  },
}));
const asker = vi.hoisted(() => ({ askerOf: vi.fn() }));
vi.mock("@/kernel/turns/request", () => asker);
const supabase = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/kernel/db/supabase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/kernel/db/supabase")>()),
  createServiceSupabaseClient: () => supabase.db,
}));

import { GET as sayGet } from "@/app/api/speech/say/route";
import { catalogUnitRows } from "@/cartridges/wall-catalog";
import { collectWallSpeakableLines, formatBoatTradePrompt } from "@/cartridges/wall-cartridges";
import { FakeDb } from "../testing/fake-db";
import { speechR2Key } from "./clip-cache";
import { commonsSentences, forgetCommonsSentences } from "./commons-allowlist";
import { speechCacheKey, TUTOR_VOICE } from "./google-cloud";

disk.dir = mkdtempSync(join(tmpdir(), "quark-clips-"));
const MP3 = new Uint8Array(1_000).map((_, i) => i % 251);
const row = catalogUnitRows().find((r) => r.payload.unitId === "world-hokulea-wayfinding")!;
const layer = row.payload.layers[0];
const LINE = [...layer.phrases, layer.question].join(" ");
const HASH = speechCacheKey(TUTOR_VOICE, LINE, true);
const PAIRED = { deviceId: "device-1", familyId: "family-1", childId: "child-1" };

let db: FakeDb;
const say = (text: string, headers: Record<string, string> = {}, ipa = "1") =>
  sayGet(new NextRequest(`https://quarktutor.org/api/speech/say?text=${encodeURIComponent(text)}&ipa=${ipa}`, { headers }));

beforeEach(() => {
  db = new FakeDb();
  db.tables.curriculum_units = catalogUnitRows().map((r) => ({ ...r }));
  supabase.db = db;
  forgetCommonsSentences();
  bucket.objects.clear();
  bucket.failing = false;
  bucket.reads = 0;
  google.configured.mockReturnValue(true);
  google.synthesize.mockReset().mockImplementation(async () => ({ mp3: MP3, cacheHit: false, hash: HASH, replacements: [{ word: "Hawaiʻi", ipa: "x" }], billedChars: 500 }));
  asker.askerOf.mockReset().mockResolvedValue({ db: null, device: null });
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("QUARK_ALLOW_PUBLIC_CLOUD_SPEECH", "");
  for (const [name, value] of Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SECRET_KEY: "sb_secret_test",
    R2_ACCOUNT_ID: "a",
    R2_BUCKET: "b",
    R2_ACCESS_KEY_ID: "c",
    R2_SECRET_ACCESS_KEY: "d",
    NEXT_PUBLIC_R2_PUBLIC_URL: "https://media.example.org",
  })) vi.stubEnv(name, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const file of readdirSync(disk.dir)) rmSync(join(disk.dir, file));
});
afterAll(() => rmSync(disk.dir, { recursive: true, force: true }));

describe("three tiers of read-aloud clips", () => {
  it("serves a showcase clip from the site itself, asking neither R2 nor the database", async () => {
    const res = await say(collectWallSpeakableLines()[0].text);
    expect([res.status, res.headers.get("X-Speech-Cache"), res.headers.get("X-Speech-Cache-Source")]).toEqual([200, "HIT", "static"]);
    expect(bucket.reads).toBe(0);
    expect(db.calls).toHaveLength(0);
    expect(asker.askerOf).not.toHaveBeenCalled();
  });

  it("serves a Commons clip from disk, else from R2, whole or in byte ranges, while paid speech is paused", async () => {
    bucket.objects.set(speechR2Key(HASH), { body: MP3, options: null });
    const whole = await say(LINE);
    expect([whole.status, whole.headers.get("X-Speech-Cache"), whole.headers.get("X-Speech-Cache-Source")]).toEqual([200, "HIT", "r2"]);
    expect(whole.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(Number(whole.headers.get("X-Hawaiian-Ipa-Count"))).toBeGreaterThanOrEqual(1);
    expect(new Uint8Array(await whole.arrayBuffer())).toEqual(MP3);

    const range = await say(LINE, { range: "bytes=0-1" });
    expect([range.status, range.headers.get("Content-Range"), range.headers.get("X-Speech-Cache-Source")]).toEqual([206, "bytes 0-1/1000", "r2"]);
    expect(new Uint8Array(await range.arrayBuffer())).toEqual(MP3.slice(0, 2));

    writeFileSync(join(disk.dir, `${HASH}.mp3`), MP3);
    expect((await say(LINE)).headers.get("X-Speech-Cache-Source")).toBe("disk");
    expect(google.synthesize).not.toHaveBeenCalled();
  });

  it("does not make a new clip for the public while paid speech is paused, and does for a paired device", async () => {
    const refused = await say(LINE);
    expect([refused.status, ((await refused.json()) as { code: string }).code]).toEqual([503, "PUBLIC_CLOUD_SPEECH_PAUSED"]);
    expect(google.synthesize).not.toHaveBeenCalled();

    asker.askerOf.mockResolvedValue({ db, device: PAIRED });
    const made = await say(LINE);
    expect([made.status, made.headers.get("X-Speech-Cache"), made.headers.get("X-Speech-Cache-Source")]).toEqual([200, "MISS", null]);
    expect(google.synthesize).toHaveBeenCalledTimes(1);

    const r2Key = speechR2Key(HASH);
    expect(bucket.objects.get(r2Key)).toEqual({ body: MP3, options: { contentType: "audio/mpeg", cacheControl: "public, max-age=31536000, immutable" } });
    expect(db.tables.content_items).toMatchObject([
      { source_slug: "quark-tts", external_id: HASH, media_type: "audio", license: "CC BY 4.0", attribution: "Quark Tutor Sulafat TTS", r2_key: r2Key, source_url: `https://media.example.org/${r2Key}`, approved: true },
    ]);
    expect(db.tables.spend_ledger).toMatchObject([
      { family_id: "family-1", device_id: "device-1", kind: "tts_generate", provider: "google", model: TUTOR_VOICE, units: 500, cost_usd: 0.015 },
    ]);

    expect((await say(LINE)).headers.get("X-Speech-Cache-Source")).toBe("r2");
    expect(google.synthesize).toHaveBeenCalledTimes(1);
  });

  it("pays once when two requests want the same new clip at the same moment", async () => {
    asker.askerOf.mockResolvedValue({ db, device: PAIRED });
    const both = await Promise.all([say(LINE), say(LINE, { range: "bytes=0-1" })]);
    expect(both.map((r) => r.status)).toEqual([200, 206]);
    expect(google.synthesize).toHaveBeenCalledTimes(1);
    expect(db.tables.spend_ledger).toHaveLength(1);
  });

  it("still speaks when R2, the media list or the ledger cannot be written", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    asker.askerOf.mockResolvedValue({ db, device: PAIRED });
    bucket.failing = true;
    db.failing = { table: "spend_ledger", op: "insert" };
    expect((await say(LINE)).status).toBe(200);
    bucket.failing = false;
    db.failing = { table: "content_items", op: "upsert" };
    expect((await say(LINE)).status).toBe(200);
    expect(quiet.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("answers 404 for words no approved unit holds, even for a paired device", async () => {
    asker.askerOf.mockResolvedValue({ db, device: PAIRED });
    for (const text of ["Say anything I like.", `${LINE} And this too.`, "", "Buy 400 crates of Sea Salt at $6 each."]) expect((await say(text)).status, text).toBe(404);
    db.tables.curriculum_units.find((r) => r.id === row.id)!.approved = false;
    forgetCommonsSentences();
    expect((await say(LINE)).status).toBe(404);
    expect(google.synthesize).not.toHaveBeenCalled();
  });

  it("lets a family's own Boat trade be spoken without asking the database for the words", async () => {
    asker.askerOf.mockResolvedValue({ db, device: PAIRED });
    expect((await say(formatBoatTradePrompt("Sea Salt", 7, 6))).status).toBe(200);
    expect(db.calls.filter((c) => c.table === "curriculum_units")).toHaveLength(0);
  });
});

describe("the sentences of approved Commons units", () => {
  it("reads Postgres once a minute, however many byte ranges are asked for", async () => {
    bucket.objects.set(speechR2Key(HASH), { body: MP3, options: null });
    for (let i = 0; i < 5; i += 1) await say(LINE, { range: `bytes=${i}-${i + 1}` });
    expect(db.calls.filter((c) => c.table === "curriculum_units")).toHaveLength(1);
    await commonsSentences(process.env, Date.now() + 61_000);
    expect(db.calls.filter((c) => c.table === "curriculum_units")).toHaveLength(2);
  });

  it("is empty with no database, answers 503 when it cannot be read, and keeps the last set through an outage", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.failing = { table: "curriculum_units", op: "select" };
    expect((await say(LINE)).status).toBe(503);
    db.failing = null;
    expect((await commonsSentences()).has(layer.question)).toBe(true);
    db.failing = { table: "curriculum_units", op: "select" };
    expect((await commonsSentences(process.env, Date.now() + 61_000)).has(layer.question)).toBe(true);
    expect(quiet).toHaveBeenCalled();
    expect((await commonsSentences({})).size).toBe(0);
  });

  it("can be imported, with everything it needs, on a host with no variables at all", async () => {
    for (const name of Object.keys(process.env)) if (/^(R2_|SUPABASE|NEXT_PUBLIC_|GOOGLE_)/.test(name)) vi.stubEnv(name, "");
    vi.resetModules();
    await expect(vi.importActual("./google-cloud")).resolves.toBeTruthy();
    await expect(vi.importActual("./clip-cache")).resolves.toBeTruthy();
    await expect(vi.importActual("./commons-allowlist")).resolves.toBeTruthy();
  });
});
