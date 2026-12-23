import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { JudgeVerdict } from "../bridge/protocol";
import { resolveJudgeProviders, type ModelAttempt, type ModelProvider } from "../model/adapter";
import { isLiveJudgeAllowed } from "./cost-guard";
import { judgeAnswer, readJudgeRequest, type JudgeOutcome, type JudgeSource } from "./judge";

// One judge request, from its raw body to the reply a child's screen may see, with the spend
// ledger written on the way. `POST /api/kernel/judge` is a thin wrapper around this, and
// `npm run judge:smoke` calls it directly.

type Env = Readonly<Record<string, string | undefined>>;

// Exactly what leaves the server. The judge's reasoning is not in it, and never is.
export type JudgeReply = { verdict: JudgeVerdict; fallbackUsed: boolean; source: JudgeSource };

// The paired device a request came from, or null for a visitor with none.
export type JudgeCaller = { familyId: string; deviceId: string } | null;

export type JudgeHandled =
  | { status: 200; body: JudgeReply; outcome: JudgeOutcome; ledger: LedgerResult | null }
  | { status: 400; body: { error: string }; outcome: null; ledger: null };

export type LedgerResult = { recorded: number; error: string | null };

const LEDGER_TIMEOUT_MS = 1_500;

// One spend_ledger line per model call that used tokens, including a call whose answer could not
// be used. It never throws and never waits long: a ledger hiccup must not cost a child their turn.
export async function recordJudgeSpend(db: SupabaseClient, attempts: readonly ModelAttempt[], caller: JudgeCaller): Promise<LedgerResult> {
  const rows = attempts
    .filter((attempt) => attempt.usage && attempt.usage.inputTokens + attempt.usage.outputTokens > 0)
    .map((attempt) => ({
      family_id: caller?.familyId ?? null,
      device_id: caller?.deviceId ?? null,
      kind: "judge",
      provider: attempt.usage!.provider,
      model: attempt.usage!.model,
      units: attempt.usage!.inputTokens + attempt.usage!.outputTokens,
      cost_usd: attempt.usage!.costUsd,
    }));
  if (rows.length === 0) return { recorded: 0, error: null };
  try {
    const { error } = await db.from("spend_ledger").insert(rows).abortSignal(AbortSignal.timeout(LEDGER_TIMEOUT_MS));
    return error ? { recorded: 0, error: error.message } : { recorded: rows.length, error: null };
  } catch (error) {
    return { recorded: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

export type JudgeContext = {
  caller: JudgeCaller;
  // The server's database client, when this host has one. Without it nothing is recorded.
  db: SupabaseClient | null;
  env?: Env;
  // The providers to use, in place of the ones the environment names (tests and the smoke).
  providers?: readonly ModelProvider[];
  signal?: AbortSignal;
};

export async function handleJudgeRequest(body: unknown, context: JudgeContext): Promise<JudgeHandled> {
  const read = readJudgeRequest(body);
  if ("error" in read) return { status: 400, body: { error: read.error }, outcome: null, ledger: null };

  const env = context.env ?? process.env;
  const cloudAllowed = isLiveJudgeAllowed({ pairedDevice: context.caller !== null }, env);
  // A paused judge resolves no provider at all, so a paid call cannot be made by mistake.
  const providers = cloudAllowed ? (context.providers ?? resolveJudgeProviders(env).providers) : [];
  const outcome = await judgeAnswer(read.input, { providers, cloudAllowed, signal: context.signal });

  let ledger: LedgerResult | null = null;
  if (context.db && outcome.attempts.length > 0) {
    ledger = await recordJudgeSpend(context.db, outcome.attempts, context.caller);
    if (ledger.error) console.error("judge: the spend ledger was not written:", ledger.error);
  }

  return {
    status: 200,
    body: { verdict: outcome.verdict, fallbackUsed: outcome.fallbackUsed, source: outcome.source },
    outcome,
    ledger,
  };
}
