import "server-only";
import { costUsd, hasPrice } from "./prices";

// The Kernel's provider-agnostic model adapter (CLAUDE.md rule 9). Everything that asks a language
// model for a structured answer goes through completeJson(), which speaks to Anthropic and to
// Google Gemini through their own official HTTP APIs with the built-in fetch (an API key per
// provider; no SDK, no consumer-subscription proxy).
//
//   - Each call has its own timeout, enforced with an AbortSignal.
//   - With more than one provider, a call that errors, times out or cannot be read is tried once
//     more on the next provider, as long as FAILOVER_NEEDS_MS of the budget is left. A provider
//     with a backup behind it is cut off FAILOVER_RESERVE_MS before the budget ends, so a slow
//     primary still leaves its backup time to answer.
//   - Every call reports exactly what it used and cost (kernel/model/prices.ts), including a call
//     that failed after the model had already answered.
//
// Nothing here runs at import time: a host with no model keys (the public site on Vercel) can
// import this file freely, and resolveJudgeProviders() simply returns no provider there.

type Env = Readonly<Record<string, string | undefined>>;
type Fetch = typeof fetch;

export type ProviderName = "anthropic" | "gemini";
export type JsonSchema = Readonly<Record<string, unknown>>;

export const DEFAULT_ANTHROPIC_MODEL = "claude-haiku-5-5";
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2026-10-21";
const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

// A backup provider is only worth trying with this much of the budget left.
export const FAILOVER_NEEDS_MS = 900;
// What a provider leaves the backup behind it. It is more than FAILOVER_NEEDS_MS because a timer
// never fires early and often fires a few milliseconds late: cut off at exactly 900 ms before the
// end, a slow primary would leave its backup 890 ms and the backup would never be tried.
export const FAILOVER_RESERVE_MS = 1_000;

export type ModelUsage = {
  provider: ProviderName;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
};

export type CompleteJsonRequest = {
  system: string;
  prompt: string;
  schema: JsonSchema;
  maxOutputTokens: number;
  timeoutMs: number;
  signal?: AbortSignal;
};

export type ProviderReply = { value: unknown; usage: ModelUsage };

export type ModelFaultKind = "timeout" | "http" | "network" | "refusal" | "cut_off" | "unparseable";

// A call that produced no usable answer. `usage` is set when the provider still billed tokens.
export class ModelCallError extends Error {
  kind: ModelFaultKind;
  usage: ModelUsage | null;
  status: number | null;

  constructor(kind: ModelFaultKind, message: string, detail: { usage?: ModelUsage | null; status?: number } = {}) {
    super(message);
    this.name = "ModelCallError";
    this.kind = kind;
    this.usage = detail.usage ?? null;
    this.status = detail.status ?? null;
  }
}

export interface ModelProvider {
  readonly name: ProviderName;
  readonly model: string;
  completeJson(request: CompleteJsonRequest): Promise<ProviderReply>;
}

// --- one HTTP call, with its own timeout ------------------------------------------------------

function timeoutError(ms: number): DOMException {
  return new DOMException(`no reply within ${ms} ms`, "TimeoutError");
}

// An AbortSignal that fires after `ms`, or as soon as the caller's own signal does.
function callSignal(ms: number, outer?: AbortSignal): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(timeoutError(ms)), Math.max(0, ms));
  const onOuterAbort = () => controller.abort(outer?.reason);
  if (outer?.aborted) onOuterAbort();
  else outer?.addEventListener("abort", onOuterAbort, { once: true });
  return {
    signal: controller.signal,
    done: () => {
      clearTimeout(timer);
      outer?.removeEventListener("abort", onOuterAbort);
    },
  };
}

function firstLine(text: string): string {
  return text.split("\n")[0].trim().slice(0, 200);
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

async function postJson(
  fetchImpl: Fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  request: CompleteJsonRequest,
): Promise<unknown> {
  const call = callSignal(request.timeoutMs, request.signal);
  try {
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: call.signal,
        cache: "no-store",
      });
    } catch (error) {
      if (isTimeout(error) || isTimeout(call.signal.reason)) {
        throw new ModelCallError("timeout", `no reply within ${request.timeoutMs} ms`);
      }
      throw new ModelCallError("network", firstLine(error instanceof Error ? error.message : String(error)));
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (isTimeout(error) || isTimeout(call.signal.reason)) {
        throw new ModelCallError("timeout", `no reply within ${request.timeoutMs} ms`);
      }
      if (!response.ok) throw new ModelCallError("http", `HTTP ${response.status}`, { status: response.status });
      throw new ModelCallError("unparseable", "the reply was not JSON");
    }

    if (!response.ok) {
      const said = (payload as { error?: { message?: unknown } } | null)?.error?.message;
      throw new ModelCallError(
        "http",
        `HTTP ${response.status}${typeof said === "string" ? `: ${firstLine(said)}` : ""}`,
        { status: response.status },
      );
    }
    return payload;
  } finally {
    call.done();
  }
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

function usageOf(provider: ProviderName, model: string, inputTokens: number, outputTokens: number): ModelUsage {
  return { provider, model, inputTokens, outputTokens, costUsd: costUsd(model, { inputTokens, outputTokens }) ?? 0 };
}

function mustHavePrice(model: string): string {
  if (!hasPrice(model)) throw new Error(`"${model}" has no price in kernel/model/prices.ts, so it cannot be called.`);
  return model;
}

function parseJsonText(text: string, usage: ModelUsage): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ModelCallError("unparseable", "the model's answer was not valid JSON", { usage });
  }
}

// --- Anthropic: POST /v1/messages, structured output, low effort --------------------------------

type AnthropicReply = {
  content?: Array<{ type?: string; text?: string }>;
  stop_reason?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  };
};

export function createAnthropicProvider(options: { apiKey: string; model?: string; fetchImpl?: Fetch }): ModelProvider {
  const model = mustHavePrice(options.model ?? DEFAULT_ANTHROPIC_MODEL);
  return {
    name: "anthropic",
    model,
    async completeJson(request) {
      const reply = (await postJson(
        options.fetchImpl ?? fetch,
        ANTHROPIC_URL,
        { "x-api-key": options.apiKey, "anthropic-version": ANTHROPIC_VERSION },
        {
          model,
          max_tokens: request.maxOutputTokens,
          system: request.system,
          messages: [{ role: "user", content: request.prompt }],
          // Low effort: the model thinks briefly or not at all, which is what a quick verdict needs.
          output_config: { effort: "low", format: { type: "json_schema", schema: request.schema } },
        },
        request,
      )) as AnthropicReply | null;

      // This adapter never asks for prompt caching, so the two cache counts are zero; they are
      // added so the total is still every input token billed if that ever changes.
      const u = reply?.usage;
      const usage = usageOf(
        "anthropic",
        model,
        count(u?.input_tokens) + count(u?.cache_creation_input_tokens) + count(u?.cache_read_input_tokens),
        count(u?.output_tokens),
      );

      if (reply?.stop_reason === "refusal") throw new ModelCallError("refusal", "the model declined to answer", { usage });
      if (reply?.stop_reason === "max_tokens") {
        throw new ModelCallError("cut_off", `the answer was cut off at ${request.maxOutputTokens} tokens`, { usage });
      }
      const text = (reply?.content ?? [])
        .filter((block) => block?.type === "text" && typeof block.text === "string")
        .map((block) => block.text)
        .join("");
      if (!text.trim()) {
        throw new ModelCallError("unparseable", `no text in the reply (stop reason: ${reply?.stop_reason ?? "none"})`, { usage });
      }
      return { value: parseJsonText(text, usage), usage };
    },
  };
}

// --- Google Gemini: POST /v1beta/models/<model>:generateContent, JSON response schema ------------

type GeminiReply = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};

const GEMINI_DECLINED = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "LANGUAGE"]);

export function createGeminiProvider(options: { apiKey: string; model?: string; fetchImpl?: Fetch }): ModelProvider {
  const model = mustHavePrice(options.model ?? DEFAULT_GEMINI_MODEL);
  return {
    name: "gemini",
    model,
    async completeJson(request) {
      const reply = (await postJson(
        options.fetchImpl ?? fetch,
        `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent`,
        { "x-goog-api-key": options.apiKey },
        {
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: "user", parts: [{ text: request.prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: request.schema,
            maxOutputTokens: request.maxOutputTokens,
            // The counterpart of Anthropic's low effort.
            thinkingConfig: { thinkingLevel: "LOW" },
          },
        },
        request,
      )) as GeminiReply | null;

      // Thinking tokens are billed as output.
      const u = reply?.usageMetadata;
      const usage = usageOf("gemini", model, count(u?.promptTokenCount), count(u?.candidatesTokenCount) + count(u?.thoughtsTokenCount));

      const blocked = reply?.promptFeedback?.blockReason;
      if (blocked) throw new ModelCallError("refusal", `the prompt was blocked (${blocked})`, { usage });
      const candidate = reply?.candidates?.[0];
      const finish = candidate?.finishReason;
      if (finish && GEMINI_DECLINED.has(finish)) throw new ModelCallError("refusal", `the model declined to answer (${finish})`, { usage });
      if (finish === "MAX_TOKENS") {
        throw new ModelCallError("cut_off", `the answer was cut off at ${request.maxOutputTokens} tokens`, { usage });
      }
      const text = (candidate?.content?.parts ?? [])
        .filter((part) => !part?.thought && typeof part?.text === "string")
        .map((part) => part.text)
        .join("");
      if (!text.trim()) {
        throw new ModelCallError("unparseable", `no text in the reply (finish reason: ${finish ?? "none"})`, { usage });
      }
      return { value: parseJsonText(text, usage), usage };
    },
  };
}

// --- which providers, in which order -------------------------------------------------------------

export type JudgeProviderMode = "auto" | "anthropic" | "gemini";

export type ResolvedProviders = {
  mode: JudgeProviderMode;
  // In the order they are tried: the primary first, then its backup.
  providers: ModelProvider[];
  // Plain-words notes on anything set but not usable (a misspelled mode, a model with no price).
  problems: string[];
};

// QUARK_JUDGE_PROVIDER picks the judge's providers:
//   auto (default)  Anthropic first, Gemini as its backup; each only when its key is set.
//   anthropic       Anthropic only.
//   gemini          Gemini only.
// QUARK_JUDGE_MODEL_ANTHROPIC and QUARK_JUDGE_MODEL_GEMINI override the model for each. A model
// with no price in kernel/model/prices.ts is refused, so no call is ever made at an unknown cost.
export function resolveJudgeProviders(env: Env = process.env, fetchImpl?: Fetch): ResolvedProviders {
  const problems: string[] = [];
  const asked = env.QUARK_JUDGE_PROVIDER?.trim().toLowerCase() || "auto";
  let mode: JudgeProviderMode = "auto";
  if (asked === "auto" || asked === "anthropic" || asked === "gemini") mode = asked;
  else problems.push(`QUARK_JUDGE_PROVIDER is "${asked}"; expected auto, anthropic or gemini. Using auto.`);

  const providers: ModelProvider[] = [];
  const add = (name: ProviderName, keyVar: string, modelVar: string, fallbackModel: string) => {
    if (mode !== "auto" && mode !== name) return;
    const apiKey = env[keyVar]?.trim();
    if (!apiKey) return;
    const model = env[modelVar]?.trim() || fallbackModel;
    if (!hasPrice(model)) {
      problems.push(`${modelVar} names "${model}", which has no price in kernel/model/prices.ts; ${name} is not used.`);
      return;
    }
    providers.push(
      name === "anthropic"
        ? createAnthropicProvider({ apiKey, model, fetchImpl })
        : createGeminiProvider({ apiKey, model, fetchImpl }),
    );
  };
  add("anthropic", "ANTHROPIC_API_KEY", "QUARK_JUDGE_MODEL_ANTHROPIC", DEFAULT_ANTHROPIC_MODEL);
  add("gemini", "GEMINI_API_KEY", "QUARK_JUDGE_MODEL_GEMINI", DEFAULT_GEMINI_MODEL);
  return { mode, providers, problems };
}

// --- one answer, from the first provider that gives a readable one --------------------------------

export type ModelAttempt = {
  provider: ProviderName;
  model: string;
  ok: boolean;
  ms: number;
  fault: { kind: ModelFaultKind; message: string } | null;
  usage: ModelUsage | null;
};

export type CompleteJsonResult<T> = {
  value: T | null;
  // Which provider's answer `value` is; null when none answered.
  served: { provider: ProviderName; model: string } | null;
  // Every call made, in order, with what each used.
  attempts: ModelAttempt[];
  ms: number;
};

export type CompleteJsonOptions<T> = {
  budgetMs: number;
  // Checks the model's JSON and returns the typed value, or null when it cannot be read.
  parse: (raw: unknown) => T | null;
  signal?: AbortSignal;
  now?: () => number;
};

// Try each provider in order until one gives an answer `parse` accepts, never running past
// `budgetMs` in total. While a backup is still to come, the provider in front of it is cut off
// FAILOVER_RESERVE_MS before the end; a backup is skipped when less than FAILOVER_NEEDS_MS is left.
export async function completeJson<T>(
  providers: readonly ModelProvider[],
  request: Omit<CompleteJsonRequest, "timeoutMs" | "signal">,
  options: CompleteJsonOptions<T>,
): Promise<CompleteJsonResult<T>> {
  const now = options.now ?? (() => Date.now());
  const start = now();
  const attempts: ModelAttempt[] = [];

  for (let i = 0; i < providers.length; i += 1) {
    const provider = providers[i];
    const left = options.budgetMs - (now() - start);
    if (left <= 0 || (i > 0 && left < FAILOVER_NEEDS_MS)) break;
    const backupFollows = i < providers.length - 1;
    const timeoutMs = backupFollows && left > FAILOVER_RESERVE_MS ? left - FAILOVER_RESERVE_MS : left;

    const began = now();
    const attempt: ModelAttempt = { provider: provider.name, model: provider.model, ok: false, ms: 0, fault: null, usage: null };
    attempts.push(attempt);
    // The provider enforces the timeout itself; this second timer holds the budget even if a
    // provider ignores its signal.
    const call = callSignal(timeoutMs, options.signal);
    try {
      const reply = await Promise.race([
        provider.completeJson({ ...request, timeoutMs, signal: call.signal }),
        new Promise<never>((_, reject) => {
          const late = () => reject(new ModelCallError("timeout", `no reply within ${timeoutMs} ms`));
          if (call.signal.aborted) late();
          else call.signal.addEventListener("abort", late, { once: true });
        }),
      ]);
      attempt.usage = reply.usage;
      const value = options.parse(reply.value);
      if (value !== null) {
        attempt.ok = true;
        attempt.ms = now() - began;
        return { value, served: { provider: provider.name, model: provider.model }, attempts, ms: now() - start };
      }
      attempt.fault = { kind: "unparseable", message: "the answer did not have the expected shape" };
    } catch (error) {
      if (error instanceof ModelCallError) {
        attempt.usage = error.usage;
        attempt.fault = { kind: error.kind, message: error.message };
      } else {
        attempt.fault = { kind: "network", message: firstLine(error instanceof Error ? error.message : String(error)) };
      }
    } finally {
      call.done();
    }
    attempt.ms = now() - began;
    if (options.signal?.aborted) break;
  }

  return { value: null, served: null, attempts, ms: now() - start };
}
