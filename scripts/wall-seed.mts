// `npm run wall:seed` — puts the Commons catalog (cartridges/wall-catalog.ts) where paired screens
// read it, and leaves it there:
//   1. Postgres: the canonical skills, the six approved Wonder Wall Cartridges and their approved
//      units. Each row has a fixed key, so seeding again updates the same rows and adds none.
//   2. Cloudflare R2: a read-aloud clip for every line of every unit. A clip already in R2 is left
//      alone; one already on this machine or shipped with the site is copied up for nothing; only
//      one that exists nowhere is synthesized, once, and written to the spend ledger.
//
// Run it again after changing the catalog. A second run with nothing changed makes no text-to-speech
// call and costs $0. It prints `Target: test (<host>)` or `Target: LIVE (<host>)` first, refuses to go
// on when the env file and QUARK_TARGET disagree, and stops itself before its text-to-speech spend
// would pass SPEND_CAP_USD.

import { registerHooks } from "node:module";

// Let Node's own TypeScript runner resolve the extensionless relative imports Next.js and Vitest use.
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

const { announceTarget, scrubSecrets } = await import("../kernel/env/target.ts");
const { createServiceSupabaseClient } = await import("../kernel/db/supabase.ts");
const { headR2Object, r2ConfigFromEnv } = await import("../kernel/storage/r2.ts");
const { CATALOG_CARTRIDGES, CATALOG_SKILLS, catalogUnitRows } = await import("../cartridges/wall-catalog.ts");
const { collectUnitSpeakableLines, inquiryUnitProblem } = await import("../cartridges/wall-cartridges.ts");
const { hasGoogleCredentials, speechCacheKey, TUTOR_VOICE } = await import("../kernel/speech/google-cloud.ts");
const { toSsmlWithHawaiianIpa } = await import("../kernel/speech/pronunciation.ts");
const { findClip, listClip, makeClip, shareClip, speechR2Key, TTS_SOURCE_SLUG } = await import("../kernel/speech/clip-cache.ts");

const SPEND_CAP_USD = 0.25;
const AT_ONCE = 8; // clips worked on at the same time

const env = process.env;
const scrub = (text: unknown) =>
  scrubSecrets(String(text), env.SUPABASE_SECRET_KEY, env.SUPABASE_DB_URL, env.R2_SECRET_ACCESS_KEY, env.R2_ACCESS_KEY_ID, env.R2_ACCOUNT_ID);

type ApiError = { code?: string; message?: string } | null;
function must(error: ApiError, what: string): void {
  if (error) throw new Error(`${what} (${error.code ?? "no code"}: ${error.message ?? "no message"})`);
}

async function seed() {
  announceTarget();
  const db = createServiceSupabaseClient();
  console.log(`R2 bucket: ${r2ConfigFromEnv().bucket}`);

  // --- nothing is written until the whole catalog is known to be good, and the tables are there ---
  const units = catalogUnitRows();
  for (const unit of units) {
    const problem = inquiryUnitProblem(unit.payload);
    if (problem) throw new Error(`The unit ${unit.payload.unitId} cannot be taught: ${problem}`);
  }
  for (const table of ["skills", "cartridges", "curriculum_units", "content_items", "spend_ledger"]) {
    must((await db.from(table).select("*").limit(1)).error, `The table ${table} did not answer`);
  }

  // --- Postgres ---
  const keysIn = async (table: string, column: string, keys: string[]) => {
    const { data, error } = await db.from(table).select(column).in(column, keys);
    must(error, `Reading ${table} failed`);
    return new Set((data as unknown as Array<Record<string, string>>).map((row) => row[column]));
  };
  const report = (what: string, keys: string[], before: Set<string>) => {
    const added = keys.filter((key) => !before.has(key)).length;
    console.log(`  ${what}: ${keys.length} (${added} added, ${keys.length - added} already there and brought up to date)`);
  };

  console.log("\nPostgres");
  const skillKeys = CATALOG_SKILLS.map((skill) => skill.key);
  const cartridgeIds: string[] = CATALOG_CARTRIDGES.map((cartridge) => cartridge.id);
  const unitIds = units.map((unit) => unit.id);
  const [skillsBefore, cartridgesBefore, unitsBefore] = [
    await keysIn("skills", "key", skillKeys),
    await keysIn("cartridges", "id", cartridgeIds),
    await keysIn("curriculum_units", "id", unitIds),
  ];
  // A skill recommends a Cartridge, and a Cartridge names its skills: skills first, then the link back.
  must((await db.from("skills").upsert([...CATALOG_SKILLS], { onConflict: "key" })).error, "Saving the skills failed");
  must((await db.from("cartridges").upsert(CATALOG_CARTRIDGES, { onConflict: "id" })).error, "Saving the Cartridges failed");
  const linked = CATALOG_SKILLS.map((skill) => ({
    ...skill,
    recommended_cartridge_id: CATALOG_CARTRIDGES.find((cartridge) => cartridge.skill_keys.includes(skill.key))?.id ?? null,
  }));
  must((await db.from("skills").upsert(linked, { onConflict: "key" })).error, "Linking the skills to their Cartridges failed");
  must((await db.from("curriculum_units").upsert(units, { onConflict: "id" })).error, "Saving the units failed");
  report("skills", skillKeys, skillsBefore);
  report("approved Cartridges", cartridgeIds, cartridgesBefore);
  report("approved units", unitIds, unitsBefore);

  const approved = await db.from("curriculum_units").select("id, cartridge_id").eq("approved", true).in("cartridge_id", cartridgeIds);
  must(approved.error, "Reading the approved units back failed");
  for (const id of cartridgeIds) console.log(`    ${id}: ${(approved.data ?? []).filter((unit) => unit.cartridge_id === id).length} approved units`);
  const extra = (approved.data ?? []).filter((unit) => !unitIds.includes(unit.id as string)).length;
  if (extra > 0) console.log(`  Note: ${extra} approved units in the database are not in this catalog. They were left as they are.`);

  // --- the read-aloud clips ---
  console.log("\nRead-aloud clips (Cloudflare R2)");
  const lines = new Map<string, { text: string; label: string }>();
  for (const unit of units) {
    for (const line of collectUnitSpeakableLines(unit.cartridge_id, unit.payload.unitId, unit.payload)) {
      lines.set(speechCacheKey(TUTOR_VOICE, line.text, true), { text: line.text, label: line.label });
    }
  }
  const listed = new Set<string>();
  for (let from = 0; ; from += 1_000) {
    const page = await db.from("content_items").select("external_id").eq("source_slug", TTS_SOURCE_SLUG).order("external_id").range(from, from + 999);
    must(page.error, "Reading content_items failed");
    for (const item of page.data ?? []) listed.add(item.external_id as string);
    if ((page.data ?? []).length < 1_000) break;
  }

  const tally = { inR2: 0, copied: { static: 0, disk: 0, r2: 0 }, made: 0, hawaiian: 0, chars: 0, usd: 0, newlyListed: 0 };
  let promised = 0; // what the clips being made right now could cost at most
  const keep = async (hash: string, line: { text: string; label: string }) => {
    if (toSsmlWithHawaiianIpa(line.text).replacements.length > 0) tally.hawaiian += 1;
    if (await headR2Object(speechR2Key(hash))) {
      tally.inR2 += 1;
    } else {
      const found = await findClip(line.text, { useHawaiianIpa: true });
      if (found) {
        await shareClip(line.text, found, db);
        tally.copied[found.source] += 1;
        listed.add(hash);
        tally.newlyListed += 1;
        console.log(`  copied from ${found.source}: ${line.label}`);
      } else {
        if (!hasGoogleCredentials()) throw new Error(`"${line.label}" has no clip yet, and Google Cloud credentials are not set.`);
        const most = (Array.from(toSsmlWithHawaiianIpa(line.text).ssml).length * 30) / 1_000_000;
        if (tally.usd + promised + most > SPEND_CAP_USD) throw new Error(`Stopped before text-to-speech spend would pass the $${SPEND_CAP_USD} cap.`);
        promised += most;
        const made = await makeClip(line.text, { useHawaiianIpa: true, db });
        promised -= most;
        tally.made += 1;
        tally.chars += made.billedChars;
        tally.usd += made.costUsd;
        // makeClip() keeps a child's sound playing when R2 is down; a seed has to know it was kept.
        if (!(await headR2Object(speechR2Key(hash)))) throw new Error(`"${line.label}" was synthesized but is not in R2.`);
        listed.add(hash);
        tally.newlyListed += 1;
        console.log(`  synthesized: ${line.label} (${made.billedChars} characters, ${Math.round(made.mp3.byteLength / 1024)} KB)`);
      }
    }
    if (!listed.has(hash)) {
      await listClip(line.text, hash, db);
      listed.add(hash);
      tally.newlyListed += 1;
    }
  };
  const waiting = [...lines];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) await keep(...next);
    }),
  );

  const rows = await db.from("content_items").select("external_id", { count: "exact", head: true }).eq("source_slug", TTS_SOURCE_SLUG).eq("approved", true);
  must(rows.error, "Counting content_items failed");
  console.log(`  ${lines.size} clips for ${units.length} units, ${tally.hawaiian} of them with ʻŌlelo Hawaiʻi sounds`);
  console.log(`  already in R2: ${tally.inR2}`);
  console.log(`  copied up at no cost: ${tally.copied.static} from the site's own clips, ${tally.copied.disk} from this machine's cache`);
  console.log(`  content_items: ${rows.count} audio rows (${tally.newlyListed} listed by this run)`);
  console.log(`  text-to-speech calls: ${tally.made}, ${tally.chars} characters, $${tally.usd.toFixed(4)} at list price (free inside Google's first million a month)`);
  const ledger = await db.from("spend_ledger").select("units, cost_usd").eq("kind", "tts_generate").is("family_id", null).limit(1_000);
  must(ledger.error, "Reading the spend ledger failed");
  const spent = (ledger.data ?? []).reduce((sum, row) => sum + Number(row.cost_usd), 0);
  console.log(`  spend ledger: ${ledger.data!.length} text-to-speech lines with no family, $${spent.toFixed(4)} in all`);
  console.log(`\nwall:seed DONE — the Commons catalog is in place.`);
}

try {
  await seed();
  process.exit(0);
} catch (error) {
  console.log(`\nwall:seed STOPPED — ${scrub(error instanceof Error ? error.message : error)}`);
  process.exit(1);
}
