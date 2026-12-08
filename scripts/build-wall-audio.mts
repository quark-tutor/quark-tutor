// Repeatable generator for static pre-baked Wonder Wall Read-Along MP3s (`npm run wall:audio`).
// Synthesizes any missing `card.read`, `card.hint.*`, and `Boat` slider clips via Google Cloud
// `en-US-Chirp3-HD-Sulafat` into `public/wall-audio/<sha256>.mp3` so production visitors hear
// the real reading voice at $0 runtime API cost and zero deployed credentials.

import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";

// Allow Node's native TypeScript runner to resolve extensionless relative `.ts` imports used by Next.js/Vitest.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (err) {
      if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[a-z0-9]+$/i.test(specifier)) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw err;
    }
  },
});

const { collectWallSpeakableLines } = await import("../cartridges/wall-cartridges.ts");
const { hasGoogleCredentials, speechCacheKey, synthesizePhraseMp3, TUTOR_VOICE, WALL_AUDIO_DIR } = await import(
  "../kernel/speech/google-cloud.ts"
);

mkdirSync(WALL_AUDIO_DIR, { recursive: true });

const lines = collectWallSpeakableLines();
const expectedFiles = new Set<string>();

let existingCount = 0;
let synthesizedCount = 0;
let cacheHitCount = 0;
let totalChars = 0;
let apiChars = 0;

for (const line of lines) {
  totalChars += line.text.length;
  const hash = speechCacheKey(TUTOR_VOICE, line.text, false);
  const fileName = `${hash}.mp3`;
  expectedFiles.add(fileName);
  const outPath = join(WALL_AUDIO_DIR, fileName);

  if (existsSync(outPath) && statSync(outPath).size > 500) {
    existingCount += 1;
    continue;
  }

  if (!hasGoogleCredentials()) {
    throw new Error(
      `Missing static clip ${fileName} for "${line.label}", and Google Cloud credentials are not configured.`,
    );
  }

  const result = await synthesizePhraseMp3(line.text, { voice: TUTOR_VOICE, useHawaiianIpa: false });
  writeFileSync(outPath, result.mp3);
  if (result.cacheHit) {
    cacheHitCount += 1;
  } else {
    synthesizedCount += 1;
    apiChars += line.text.length;
  }
  console.log(
    `[wall:audio] ${result.cacheHit ? "copied" : "synthesized"} ${fileName.slice(0, 12)}... (${Math.round(result.mp3.byteLength / 1024)} KB) — ${line.label}`,
  );
}

let totalBytes = 0;
const pruned: string[] = [];
for (const entry of readdirSync(WALL_AUDIO_DIR)) {
  if (!entry.endsWith(".mp3")) continue;
  const fullPath = join(WALL_AUDIO_DIR, entry);
  if (!expectedFiles.has(entry)) {
    unlinkSync(fullPath);
    pruned.push(entry);
    continue;
  }
  totalBytes += statSync(fullPath).size;
}

const estimatedListUsd = ((apiChars / 1_000_000) * 30).toFixed(4);
console.log(
  `\n[wall:audio] Done: ${lines.length} clips ready (${existingCount} already on disk, ${cacheHitCount} reused from local cache, ${synthesizedCount} synthesized via ${TUTOR_VOICE}).`,
);
console.log(
  `[wall:audio] Total text: ${totalChars} chars (new API chars: ${apiChars}, ~$${estimatedListUsd} at $30/1M list rate; $0 if within monthly free tier).`,
);
console.log(`[wall:audio] Total static MP3 size: ${(totalBytes / 1024).toFixed(1)} KB across ${expectedFiles.size} files.`);
if (pruned.length > 0) {
  console.log(`[wall:audio] Pruned ${pruned.length} orphaned .mp3 file(s) from public/wall-audio/: ${pruned.join(", ")}`);
}
