import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { collectUnitSpeakableLines, inquiryUnitProblem, type InquiryUnit, type WallCartridgeSpec } from "../../cartridges/wall-cartridges";
import { createServiceSupabaseClient, hasServiceSupabaseEnv } from "../db/supabase";
import { readAllRows } from "../turns/shared";
import { splitIntoPhrases } from "./pronunciation";

// Every sentence of every approved unit in the Commons: what "Read it to me" may speak beyond the
// showcase lines built into the site (kernel/speech/allowlist.ts).
//
// The set is kept in memory for a minute, so the byte ranges iPad Safari asks for do not each read
// Postgres. A unit approved, or withdrawn, a moment ago is therefore noticed within a minute.

type Env = Readonly<Record<string, string | undefined>>;
type UnitRow = { cartridge_id: string; payload: unknown };

const TTL_MS = 60_000;
let kept: { sentences: ReadonlySet<string>; until: number } | null = null;
let reading: Promise<ReadonlySet<string>> | null = null;

export function sentencesOfUnits(rows: readonly UnitRow[]): Set<string> {
  const sentences = new Set<string>();
  for (const row of rows) {
    if (inquiryUnitProblem(row.payload)) continue;
    for (const line of collectUnitSpeakableLines(row.cartridge_id as WallCartridgeSpec["id"], row.cartridge_id, row.payload as InquiryUnit)) {
      for (const sentence of splitIntoPhrases(line.text)) sentences.add(sentence);
    }
  }
  return sentences;
}

async function readSentences(db: SupabaseClient): Promise<ReadonlySet<string>> {
  const rows = await readAllRows<UnitRow>("Reading the approved units failed", (from, to) =>
    db.from("curriculum_units").select("cartridge_id, payload").eq("approved", true).order("id", { ascending: true }).range(from, to),
  );
  return sentencesOfUnits(rows);
}

export function forgetCommonsSentences(): void {
  kept = null;
  reading = null;
}

// Empty on a host with no database (the public site). Throws when the database cannot be reached
// and nothing was read before; an older set is used if there is one.
export async function commonsSentences(env: Env = process.env, now: number = Date.now()): Promise<ReadonlySet<string>> {
  if (!hasServiceSupabaseEnv(env)) return new Set();
  if (kept && now < kept.until) return kept.sentences;
  reading ??= readSentences(createServiceSupabaseClient(env)).finally(() => {
    reading = null;
  });
  try {
    const sentences = await reading;
    kept = { sentences, until: now + TTL_MS };
    return sentences;
  } catch (error) {
    if (!kept) throw error;
    console.error("speech: the approved units could not be read again:", error instanceof Error ? error.message : error);
    return kept.sentences;
  }
}
