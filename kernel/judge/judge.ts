import "server-only";
import { isObviousNonGuess, isPlainObject, judgeByWordRule, type JudgeVerdict } from "../bridge/protocol";
import { completeJson, type ModelAttempt, type ModelProvider, type ProviderName } from "../model/adapter";
import { buildJudgePrompt, JUDGE_SCHEMA, JUDGE_SYSTEM_PROMPT, readJudgement, type JudgeInput, type Judgement } from "./prompt";

// The judge of a child's answer. A model reads the card's words, the question, the answers the
// card accepts, the clues shown so far and the child's answer, and returns a verdict with one line
// of reasoning. Only the verdict goes back to the Cartridge, which shows the line it wrote in
// advance for that verdict; the reasoning never leaves the server (rule 3).
//
//   1. A blank or a plain "I don't know" is settled by rule, with no model call.
//   2. Where the live judge is allowed (kernel/judge/cost-guard.ts) and a provider is configured,
//      the model judges, with failover to the backup provider (kernel/model/adapter.ts).
//   3. If no model gives a verdict within JUDGE_BUDGET_MS, the word rule judges instead, and
//      the reply says so with `fallbackUsed: true`.

// The whole wait, every provider tried: a child is waiting on the reply.
export const JUDGE_BUDGET_MS = 3_000;
// Room for a little thinking and a one-sentence reason.
export const JUDGE_MAX_OUTPUT_TOKENS = 512;

export type JudgeSource = ProviderName | "word-rule";

export type JudgeOutcome = {
  verdict: JudgeVerdict;
  source: JudgeSource;
  // True when a model should have judged but the word rule did: the live judge was paused, no
  // provider was configured, or none answered in time.
  fallbackUsed: boolean;
  // The model's one line on what the answer got or missed. Server-side only.
  reason: string | null;
  // Every model call made, with what it used and cost.
  attempts: ModelAttempt[];
  ms: number;
};

export type JudgeOptions = {
  providers: readonly ModelProvider[];
  // Whether a paid model call may be made for this request (kernel/judge/cost-guard.ts).
  cloudAllowed: boolean;
  budgetMs?: number;
  signal?: AbortSignal;
  now?: () => number;
};

export async function judgeAnswer(input: JudgeInput, options: JudgeOptions): Promise<JudgeOutcome> {
  const now = options.now ?? (() => Date.now());
  const start = now();

  if (isObviousNonGuess(input.childAnswer)) {
    return { verdict: "not_a_guess", source: "word-rule", fallbackUsed: false, reason: null, attempts: [], ms: 0 };
  }

  let attempts: ModelAttempt[] = [];
  if (options.cloudAllowed && options.providers.length > 0) {
    const result = await completeJson<Judgement>(
      options.providers,
      {
        system: JUDGE_SYSTEM_PROMPT,
        prompt: buildJudgePrompt(input),
        schema: JUDGE_SCHEMA,
        maxOutputTokens: JUDGE_MAX_OUTPUT_TOKENS,
      },
      {
        budgetMs: options.budgetMs ?? JUDGE_BUDGET_MS,
        parse: (raw) => readJudgement(raw, input.hintsShown.length),
        signal: options.signal,
        now,
      },
    );
    attempts = result.attempts;
    if (result.value && result.served) {
      return {
        verdict: result.value.verdict,
        source: result.served.provider,
        fallbackUsed: false,
        reason: result.value.reason,
        attempts,
        ms: now() - start,
      };
    }
  }

  return {
    verdict: judgeByWordRule(input.acceptedAnswers, input.childAnswer),
    source: "word-rule",
    fallbackUsed: true,
    reason: null,
    attempts,
    ms: now() - start,
  };
}

// --- reading a request -----------------------------------------------------------------------

// The most a request may carry before it is refused outright (the prompt builder trims further).
const MAX_FIELD_CHARS = 8_000;
const MAX_LIST_ITEMS = 100;

const isText = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_FIELD_CHARS;
const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= MAX_LIST_ITEMS && value.every(isText);

// A judge request, read as untrusted. Only the six fields the judge needs are taken; anything
// else in the body (an identity field sent by mistake, say) is dropped here and goes no further.
export function readJudgeRequest(body: unknown): { input: JudgeInput } | { error: string } {
  if (!isPlainObject(body)) return { error: "The request body must be a JSON object." };
  if (!isText(body.prompt) || !body.prompt.trim()) return { error: "prompt (the question) is required." };
  if (!isText(body.childAnswer)) return { error: "childAnswer must be text." };
  if (!isTextList(body.acceptedAnswers)) return { error: "acceptedAnswers must be a list of text." };
  if (body.hintsShown !== undefined && !isTextList(body.hintsShown)) return { error: "hintsShown must be a list of text." };
  if (body.cardText !== undefined && !isText(body.cardText)) return { error: "cardText must be text." };
  if (body.rubric !== undefined && !isText(body.rubric)) return { error: "rubric must be text." };
  return {
    input: {
      prompt: body.prompt,
      acceptedAnswers: body.acceptedAnswers,
      childAnswer: body.childAnswer,
      hintsShown: body.hintsShown ?? [],
      ...(body.cardText !== undefined && { cardText: body.cardText }),
      ...(body.rubric !== undefined && { rubric: body.rubric }),
    },
  };
}
