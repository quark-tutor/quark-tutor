import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getR2Object, hasR2Env, publicR2Url, putR2Object } from "../storage/r2";
import { describeDbError } from "../turns/shared";
import { CACHE_DIR, speechCacheKey, synthesizePhraseMp3, TUTOR_VOICE, WALL_AUDIO_DIR } from "./google-cloud";
import { toSsmlWithHawaiianIpa } from "./pronunciation";

// The tutor's read-aloud clips, in three tiers. One sentence has one clip for every child
// everywhere, because no clip ever holds a name:
//
//   static  public/wall-audio/   the 42 showcase clips, shipped with the site
//   disk    .speech-cache/       this machine's own copies
//   r2      speech/sulafat/      Cloudflare R2: the shared store, with no charge for reading
//
// A clip found in any tier costs nothing, so all three are read even while paid synthesis is
// paused. A new clip is synthesized once, then kept on disk and in R2, listed in content_items, and
// written to the spend ledger.

type Env = Readonly<Record<string, string | undefined>>;

export type ClipSource = "static" | "disk" | "r2";
export type FoundClip = { mp3: Uint8Array; hash: string; source: ClipSource; ipaCount: number };

export const TTS_SOURCE_SLUG = "quark-tts";
const TTS_USD_PER_MILLION_CHARS = 30; // Chirp 3 HD list price; the first million a month is free

export const speechR2Key = (hash: string) => `speech/sulafat/${hash}.mp3`;

export const ipaCountOf = (text: string, useHawaiianIpa: boolean) =>
  useHawaiianIpa ? toSsmlWithHawaiianIpa(text).replacements.length : 0;

export async function findClip(text: string, options: { useHawaiianIpa: boolean }, env: Env = process.env): Promise<FoundClip | null> {
  const hash = speechCacheKey(TUTOR_VOICE, text, options.useHawaiianIpa);
  const found = (mp3: Uint8Array, source: ClipSource): FoundClip => ({
    mp3,
    hash,
    source,
    ipaCount: ipaCountOf(text, options.useHawaiianIpa),
  });
  for (const [dir, source] of [[WALL_AUDIO_DIR, "static"], [CACHE_DIR, "disk"]] as const) {
    const path = join(dir, `${hash}.mp3`);
    if (existsSync(path)) return found(new Uint8Array(readFileSync(path)), source);
  }
  if (!hasR2Env(env)) return null;
  try {
    const object = await getR2Object(speechR2Key(hash));
    return object && object.body.byteLength > 0 ? found(object.body, "r2") : null;
  } catch (error) {
    console.error("speech: R2 could not be read:", error instanceof Error ? error.message : error);
    return null;
  }
}

// Put a clip in R2 and list it in content_items. Throws, so the seed can say what failed.
export async function shareClip(text: string, clip: { mp3: Uint8Array; hash: string }, db: SupabaseClient | null): Promise<void> {
  const r2Key = speechR2Key(clip.hash);
  await putR2Object(r2Key, clip.mp3, { contentType: "audio/mpeg", cacheControl: "public, max-age=31536000, immutable" });
  if (db) await listClip(text, clip.hash, db);
}

export async function listClip(text: string, hash: string, db: SupabaseClient): Promise<void> {
  const r2Key = speechR2Key(hash);
  const { error } = await db.from("content_items").upsert(
    {
      source_slug: TTS_SOURCE_SLUG,
      external_id: hash,
      media_type: "audio",
      title: text.slice(0, 200),
      creator: TUTOR_VOICE,
      license: "CC BY 4.0",
      attribution: "Quark Tutor Sulafat TTS",
      r2_key: r2Key,
      source_url: publicR2Url(r2Key) ?? `r2://${r2Key}`,
      approved: true,
    },
    { onConflict: "source_slug,external_id" },
  );
  if (error) throw new Error(`Listing the clip in content_items failed (${describeDbError(error)})`);
}

export type NewClip = { mp3: Uint8Array; hash: string; ipaCount: number; billedChars: number; costUsd: number };

type MakeOptions = { useHawaiianIpa: boolean; db?: SupabaseClient | null; familyId?: string | null; deviceId?: string | null };

const inTheMaking = new Map<string, Promise<NewClip>>();

// Synthesize a clip that no tier holds, and keep it. Two requests for the same clip at the same
// moment pay for one.
export function makeClip(text: string, options: MakeOptions, env: Env = process.env): Promise<NewClip> {
  const hash = speechCacheKey(TUTOR_VOICE, text, options.useHawaiianIpa);
  const already = inTheMaking.get(hash);
  if (already) return already;
  const making = synthesizeAndKeep(text, options, env).finally(() => inTheMaking.delete(hash));
  inTheMaking.set(hash, making);
  return making;
}

// The child hears the clip whether or not the keeping works: a failure there is logged, and the
// next request tries again.
async function synthesizeAndKeep(text: string, options: MakeOptions, env: Env): Promise<NewClip> {
  const made = await synthesizePhraseMp3(text, { useHawaiianIpa: options.useHawaiianIpa });
  const billedChars = made.cacheHit ? 0 : made.billedChars;
  const clip: NewClip = {
    mp3: made.mp3,
    hash: made.hash,
    ipaCount: options.useHawaiianIpa ? made.replacements.length : 0,
    billedChars,
    costUsd: (billedChars * TTS_USD_PER_MILLION_CHARS) / 1_000_000,
  };
  const db = options.db ?? null;
  const keep: Promise<void>[] = [];
  if (hasR2Env(env)) keep.push(shareClip(text, clip, db));
  if (db && billedChars > 0) {
    keep.push(
      (async () => {
        const { error } = await db.from("spend_ledger").insert({
          family_id: options.familyId ?? null,
          device_id: options.deviceId ?? null,
          kind: "tts_generate",
          provider: "google",
          model: TUTOR_VOICE,
          units: billedChars,
          cost_usd: clip.costUsd,
        });
        if (error) throw new Error(`Writing the spend ledger failed (${describeDbError(error)})`);
      })(),
    );
  }
  for (const kept of await Promise.allSettled(keep)) {
    if (kept.status === "rejected") {
      console.error("speech: a new clip was not fully kept:", kept.reason instanceof Error ? kept.reason.message : kept.reason);
    }
  }
  return clip;
}
