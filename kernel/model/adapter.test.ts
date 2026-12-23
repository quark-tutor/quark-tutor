import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  completeJson,
  createAnthropicProvider,
  createGeminiProvider,
  DEFAULT_ANTHROPIC_MODEL,
  DEFAULT_GEMINI_MODEL,
  FAILOVER_NEEDS_MS,
  FAILOVER_RESERVE_MS,
  ModelCallError,
  resolveJudgeProviders,
  type ModelProvider,
} from "./adapter";
import { costUsd, hasPrice, MODEL_PRICES, PRICES_CHECKED } from "./prices";

// Every test here is offline: `fetch` is a mock, and time is the test's own.

const SCHEMA = {
  type: "object",
  properties: { reason: { type: "string" }, verdict: { type: "string", enum: ["right", "not_yet"] } },
  required: ["reason", "verdict"],
  additionalProperties: false,
};
const REQUEST = { system: "Judge the answer.", prompt: "The child's answer: twelve", schema: SCHEMA, maxOutputTokens: 512 };
const ANSWER = { reason: "Says twelve.", verdict: "right" };
const parse = (raw: unknown) => {
  const value = raw as { verdict?: unknown } | null;
  return value && (value.verdict === "right" || value.verdict === "not_yet") ? (value as typeof ANSWER) : null;
};

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown>; signal: AbortSignal };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const anthropicReply = (text: string, extra: Record<string, unknown> = {}) => ({
  content: [{ type: "thinking", thinking: "" }, { type: "text", text }],
  stop_reason: "end_turn",
  usage: { input_tokens: 1_200, output_tokens: 60 },
  ...extra,
});

const geminiReply = (text: string, extra: Record<string, unknown> = {}) => ({
  candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
  usageMetadata: { promptTokenCount: 1_000, candidatesTokenCount: 30, thoughtsTokenCount: 20, totalTokenCount: 1_050 },
  ...extra,
});

// A fetch that answers from a queue of replies, one per call, and records what it was sent.
function mockFetch(...replies: Array<Response | Error | "hang">) {
  const calls: Call[] = [];
  const impl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const signal = init?.signal as AbortSignal;
    calls.push({
      url: String(url),
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      signal,
    });
    const reply = replies.shift();
    if (reply === undefined) throw new Error("mock fetch: no reply queued");
    if (reply === "hang") {
      // Like the real fetch: nothing comes back until the signal aborts the call.
      return new Promise<Response>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    }
    if (reply instanceof Error) throw reply;
    return reply;
  });
  return { fetchImpl: impl as unknown as typeof fetch, calls };
}

describe("model prices", () => {
  it("prices the default judge models at the December 2026 list prices", () => {
    expect(PRICES_CHECKED).toBe("2026-12-23");
    expect(MODEL_PRICES[DEFAULT_ANTHROPIC_MODEL]).toMatchObject({ input: 0.1, output: 0.5 });
    expect(MODEL_PRICES[DEFAULT_GEMINI_MODEL]).toMatchObject({ input: 0.3, output: 2.5 });

    // 1,200 in and 60 out on Haiku 5.5: (1200 x 0.10 + 60 x 0.50) / 1,000,000
    expect(costUsd("claude-haiku-5-5", { inputTokens: 1_200, outputTokens: 60 })).toBeCloseTo(0.00015, 10);
    // 1,000 in and 50 out on Gemini 3.5 Flash-Lite: (1000 x 0.30 + 50 x 2.50) / 1,000,000
    expect(costUsd("gemini-3.5-flash-lite", { inputTokens: 1_000, outputTokens: 50 })).toBeCloseTo(0.000425, 10);
  });

  it("charges Haiku 5.5's long-prompt rates only above 100,000 input tokens, and prices nothing it does not know", () => {
    expect(costUsd("claude-haiku-5-5", { inputTokens: 100_000, outputTokens: 0 })).toBeCloseTo(0.01, 10);
    expect(costUsd("claude-haiku-5-5", { inputTokens: 100_001, outputTokens: 0 })).toBeCloseTo(0.0500005, 10);
    expect(hasPrice("some-future-model")).toBe(false);
    expect(costUsd("some-future-model", { inputTokens: 10, outputTokens: 10 })).toBeNull();
    expect(hasPrice("toString")).toBe(false);
  });
});

describe("Anthropic provider", () => {
  it("asks the Messages API for schema-constrained JSON at low effort and reports exact usage and cost", async () => {
    const { fetchImpl, calls } = mockFetch(json(anthropicReply(JSON.stringify(ANSWER))));
    const provider = createAnthropicProvider({ apiKey: "sk-ant-test", fetchImpl });
    const reply = await provider.completeJson({ ...REQUEST, timeoutMs: 1_000 });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.anthropic.com/v1/messages");
    expect(calls[0].headers["x-api-key"]).toBe("sk-ant-test");
    expect(calls[0].headers["anthropic-version"]).toBe("2026-10-21");
    expect(calls[0].body).toEqual({
      model: "claude-haiku-5-5",
      max_tokens: 512,
      system: REQUEST.system,
      messages: [{ role: "user", content: REQUEST.prompt }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    });

    expect(reply.value).toEqual(ANSWER);
    expect(reply.usage).toEqual({
      provider: "anthropic",
      model: "claude-haiku-5-5",
      inputTokens: 1_200,
      outputTokens: 60,
      costUsd: expect.closeTo(0.00015, 10),
    });
  });

  it("treats a refusal, a cut-off answer and malformed JSON as faults that still report what was billed", async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [anthropicReply("", { content: [], stop_reason: "refusal" }), "refusal"],
      [anthropicReply('{"reason":"Says tw', { stop_reason: "max_tokens" }), "cut_off"],
      [anthropicReply("Sure! The verdict is right."), "unparseable"],
      [anthropicReply("", { content: [{ type: "thinking", thinking: "" }] }), "unparseable"],
    ];
    for (const [body, kind] of cases) {
      const { fetchImpl } = mockFetch(json(body));
      const provider = createAnthropicProvider({ apiKey: "k", fetchImpl });
      const error = await provider.completeJson({ ...REQUEST, timeoutMs: 1_000 }).catch((e: unknown) => e);
      expect(error, kind).toBeInstanceOf(ModelCallError);
      expect((error as ModelCallError).kind, kind).toBe(kind);
      expect((error as ModelCallError).usage?.inputTokens, kind).toBe(1_200);
    }
  });

  it("reports an HTTP error with its status and the API's own first line, and a network failure as one", async () => {
    const overloaded = mockFetch(json({ type: "error", error: { type: "overloaded_error", message: "Overloaded" } }, 529));
    const http = await createAnthropicProvider({ apiKey: "k", fetchImpl: overloaded.fetchImpl })
      .completeJson({ ...REQUEST, timeoutMs: 1_000 })
      .catch((e: unknown) => e as ModelCallError);
    expect(http).toMatchObject({ kind: "http", status: 529, message: "HTTP 529: Overloaded", usage: null });

    const down = mockFetch(new TypeError("fetch failed"));
    const network = await createAnthropicProvider({ apiKey: "k", fetchImpl: down.fetchImpl })
      .completeJson({ ...REQUEST, timeoutMs: 1_000 })
      .catch((e: unknown) => e as ModelCallError);
    expect(network).toMatchObject({ kind: "network", message: "fetch failed" });
  });

  it("refuses a model that has no price, so no call is made at an unknown cost", () => {
    expect(() => createAnthropicProvider({ apiKey: "k", model: "claude-unpriced-9" })).toThrow(/no price/);
    expect(() => createGeminiProvider({ apiKey: "k", model: "gemini-unpriced-9" })).toThrow(/no price/);
  });
});

describe("Gemini provider", () => {
  it("asks generateContent for JSON by schema, with the key in a header, and bills thinking as output", async () => {
    const { fetchImpl, calls } = mockFetch(json(geminiReply(JSON.stringify(ANSWER))));
    const provider = createGeminiProvider({ apiKey: "AIza-test", fetchImpl });
    const reply = await provider.completeJson({ ...REQUEST, timeoutMs: 1_000 });

    expect(calls[0].url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
    expect(calls[0].url).not.toContain("AIza-test");
    expect(calls[0].headers["x-goog-api-key"]).toBe("AIza-test");
    expect(calls[0].body).toEqual({
      systemInstruction: { parts: [{ text: REQUEST.system }] },
      contents: [{ role: "user", parts: [{ text: REQUEST.prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: SCHEMA,
        maxOutputTokens: 512,
        thinkingConfig: { thinkingLevel: "LOW" },
      },
    });

    expect(reply.value).toEqual(ANSWER);
    // 30 answer tokens + 20 thinking tokens are both output.
    expect(reply.usage).toEqual({
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      inputTokens: 1_000,
      outputTokens: 50,
      costUsd: expect.closeTo(0.000425, 10),
    });
  });

  it("treats a blocked prompt, a safety stop, a cut-off answer and malformed JSON as faults", async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [geminiReply("", { candidates: [], promptFeedback: { blockReason: "SAFETY" } }), "refusal"],
      [geminiReply("", { candidates: [{ content: { parts: [] }, finishReason: "PROHIBITED_CONTENT" }] }), "refusal"],
      [geminiReply('{"reason":"Say', { candidates: [{ content: { parts: [{ text: '{"reason":"Say' }] }, finishReason: "MAX_TOKENS" }] }), "cut_off"],
      [geminiReply("verdict: right"), "unparseable"],
    ];
    for (const [body, kind] of cases) {
      const { fetchImpl } = mockFetch(json(body));
      const error = await createGeminiProvider({ apiKey: "k", fetchImpl })
        .completeJson({ ...REQUEST, timeoutMs: 1_000 })
        .catch((e: unknown) => e);
      expect((error as ModelCallError).kind, kind).toBe(kind);
    }
  });
});

describe("per-call timeout", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("aborts a call that has not answered by its timeout, through the AbortSignal it gave fetch", async () => {
    const { fetchImpl, calls } = mockFetch("hang");
    const pending = createAnthropicProvider({ apiKey: "k", fetchImpl })
      .completeJson({ ...REQUEST, timeoutMs: 800 })
      .catch((e: unknown) => e as ModelCallError);

    await vi.advanceTimersByTimeAsync(799);
    expect(calls[0].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls[0].signal.aborted).toBe(true);
    expect(await pending).toMatchObject({ kind: "timeout", message: "no reply within 800 ms" });
  });

  it("also stops when the caller's own signal aborts", async () => {
    const { fetchImpl, calls } = mockFetch("hang");
    const caller = new AbortController();
    const pending = createGeminiProvider({ apiKey: "k", fetchImpl })
      .completeJson({ ...REQUEST, timeoutMs: 5_000, signal: caller.signal })
      .catch((e: unknown) => e as ModelCallError);
    await vi.advanceTimersByTimeAsync(10);
    caller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls[0].signal.aborted).toBe(true);
    expect(await pending).toBeInstanceOf(ModelCallError);
  });
});

describe("completeJson: budget and failover", () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => vi.useRealTimers());

  const both = (anthropic: ReturnType<typeof mockFetch>, gemini: ReturnType<typeof mockFetch>): ModelProvider[] => [
    createAnthropicProvider({ apiKey: "a", fetchImpl: anthropic.fetchImpl }),
    createGeminiProvider({ apiKey: "g", fetchImpl: gemini.fetchImpl }),
  ];

  it("answers from the primary and never calls the backup when the primary is fine", async () => {
    const anthropic = mockFetch(json(anthropicReply(JSON.stringify(ANSWER))));
    const gemini = mockFetch();
    const result = await completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse });
    expect(result.value).toEqual(ANSWER);
    expect(result.served).toEqual({ provider: "anthropic", model: "claude-haiku-5-5" });
    expect(result.attempts).toHaveLength(1);
    expect(gemini.calls).toHaveLength(0);
  });

  it("fails over to the backup when the primary errors, and reports both attempts", async () => {
    const anthropic = mockFetch(json({ error: { message: "Overloaded" } }, 529));
    const gemini = mockFetch(json(geminiReply(JSON.stringify(ANSWER))));
    const result = await completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse });
    expect(result.value).toEqual(ANSWER);
    expect(result.served).toEqual({ provider: "gemini", model: "gemini-3.5-flash-lite" });
    expect(result.attempts.map((a) => [a.provider, a.ok, a.fault?.kind ?? null])).toEqual([
      ["anthropic", false, "http"],
      ["gemini", true, null],
    ]);
    expect(result.attempts[0].usage).toBeNull();
    expect(result.attempts[1].usage?.costUsd).toBeGreaterThan(0);
  });

  it("fails over when the primary's answer cannot be read, and still counts what that answer cost", async () => {
    for (const unreadable of ["not json at all", JSON.stringify({ reason: "?", verdict: "maybe" })]) {
      const anthropic = mockFetch(json(anthropicReply(unreadable)));
      const gemini = mockFetch(json(geminiReply(JSON.stringify(ANSWER))));
      const result = await completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse });
      expect(result.served?.provider).toBe("gemini");
      expect(result.attempts[0]).toMatchObject({ ok: false, fault: { kind: "unparseable" } });
      expect(result.attempts[0].usage?.costUsd).toBeCloseTo(0.00015, 10);
    }
  });

  it("fails over when the primary refuses", async () => {
    const anthropic = mockFetch(json(anthropicReply("", { content: [], stop_reason: "refusal" })));
    const gemini = mockFetch(json(geminiReply(JSON.stringify(ANSWER))));
    const result = await completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse });
    expect(result.served?.provider).toBe("gemini");
    expect(result.attempts[0].fault?.kind).toBe("refusal");
  });

  it("cuts a slow primary off a full second before the budget ends, and the backup answers inside it", async () => {
    expect(FAILOVER_RESERVE_MS).toBeGreaterThan(FAILOVER_NEEDS_MS);
    const anthropic = mockFetch("hang");
    const gemini = mockFetch(json(geminiReply(JSON.stringify(ANSWER))));
    const pending = completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse });

    await vi.advanceTimersByTimeAsync(3_000 - FAILOVER_RESERVE_MS - 1);
    expect(gemini.calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);

    const result = await pending;
    expect(anthropic.calls[0].signal.aborted).toBe(true);
    expect(result.served?.provider).toBe("gemini");
    expect(result.attempts[0]).toMatchObject({ provider: "anthropic", ok: false, ms: 2_000, fault: { kind: "timeout" } });
    expect(result.ms).toBeLessThanOrEqual(3_000);
  });

  it("still tries the backup when the primary's cut-off fires late, as a real timer does", async () => {
    // The clock the adapter reads runs 60 ms ahead of its timers once the primary has been cut off.
    let late = 0;
    const anthropic = mockFetch("hang");
    const gemini = mockFetch(json(geminiReply(JSON.stringify(ANSWER))));
    const pending = completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse, now: () => Date.now() + late });
    await vi.advanceTimersByTimeAsync(1_999);
    late = 60;
    await vi.advanceTimersByTimeAsync(1);
    const result = await pending;
    expect(result.attempts[0].fault?.kind).toBe("timeout");
    expect(gemini.calls).toHaveLength(1);
    expect(result.served?.provider).toBe("gemini");
  });

  it("gives up at the budget when both providers hang, having tried each once", async () => {
    const anthropic = mockFetch("hang");
    const gemini = mockFetch("hang");
    const pending = completeJson(both(anthropic, gemini), REQUEST, { budgetMs: 3_000, parse });
    await vi.advanceTimersByTimeAsync(3_000);
    const result = await pending;
    expect(result.value).toBeNull();
    expect(result.served).toBeNull();
    expect(result.attempts.map((a) => [a.provider, a.fault?.kind, a.ms])).toEqual([
      ["anthropic", "timeout", 2_000],
      ["gemini", "timeout", 1_000],
    ]);
    expect(result.ms).toBe(3_000);
  });

  it("tries the backup with exactly 900 ms left, and not with less", async () => {
    let clock = 0;
    const failsAt = (ms: number): ModelProvider => ({
      name: "anthropic",
      model: "claude-haiku-5-5",
      completeJson: async () => {
        clock = ms;
        throw new ModelCallError("http", "HTTP 500", { status: 500 });
      },
    });
    const backupCall = vi.fn(async () => ({
      value: ANSWER,
      usage: { provider: "gemini" as const, model: "gemini-3.5-flash-lite", inputTokens: 1_000, outputTokens: 50, costUsd: 0.000425 },
    }));
    const backup: ModelProvider = { name: "gemini", model: "gemini-3.5-flash-lite", completeJson: backupCall };

    // The primary fails 2,150 ms into a 3,000 ms budget: 850 ms are left, so the backup is skipped.
    clock = 0;
    const tooLate = await completeJson([failsAt(2_150), backup], REQUEST, { budgetMs: 3_000, parse, now: () => clock });
    expect(tooLate.value).toBeNull();
    expect(tooLate.attempts).toHaveLength(1);
    expect(backupCall).not.toHaveBeenCalled();

    // It fails at 2,100 ms: exactly 900 ms are left, and the backup is given all of them.
    clock = 0;
    const inTime = await completeJson([failsAt(2_100), backup], REQUEST, { budgetMs: 3_000, parse, now: () => clock });
    expect(inTime.served?.provider).toBe("gemini");
    expect(backupCall).toHaveBeenCalledTimes(1);
    expect(backupCall.mock.calls[0]).toMatchObject([{ timeoutMs: 900 }]);
  });
});

describe("resolveJudgeProviders", () => {
  const KEYS = { ANTHROPIC_API_KEY: "a-key", GEMINI_API_KEY: "g-key" };

  it("uses Anthropic first and Gemini as its backup in auto mode, the default", () => {
    for (const env of [KEYS, { ...KEYS, QUARK_JUDGE_PROVIDER: "auto" }, { ...KEYS, QUARK_JUDGE_PROVIDER: " AUTO " }]) {
      const resolved = resolveJudgeProviders(env);
      expect(resolved.mode).toBe("auto");
      expect(resolved.providers.map((p) => `${p.name}/${p.model}`)).toEqual([
        "anthropic/claude-haiku-5-5",
        "gemini/gemini-3.5-flash-lite",
      ]);
      expect(resolved.problems).toEqual([]);
    }
  });

  it("uses whichever key is set, and nothing on a host with no keys", () => {
    expect(resolveJudgeProviders({ GEMINI_API_KEY: "g" }).providers.map((p) => p.name)).toEqual(["gemini"]);
    expect(resolveJudgeProviders({ ANTHROPIC_API_KEY: "a" }).providers.map((p) => p.name)).toEqual(["anthropic"]);
    expect(resolveJudgeProviders({}).providers).toEqual([]);
    expect(resolveJudgeProviders({ ANTHROPIC_API_KEY: "  ", GEMINI_API_KEY: "" }).providers).toEqual([]);
  });

  it("pins one provider when QUARK_JUDGE_PROVIDER names it", () => {
    expect(resolveJudgeProviders({ ...KEYS, QUARK_JUDGE_PROVIDER: "anthropic" }).providers.map((p) => p.name)).toEqual(["anthropic"]);
    expect(resolveJudgeProviders({ ...KEYS, QUARK_JUDGE_PROVIDER: "gemini" }).providers.map((p) => p.name)).toEqual(["gemini"]);
    expect(resolveJudgeProviders({ ANTHROPIC_API_KEY: "a", QUARK_JUDGE_PROVIDER: "gemini" }).providers).toEqual([]);
  });

  it("falls back to auto, with a note, when the mode is not one it knows", () => {
    const resolved = resolveJudgeProviders({ ...KEYS, QUARK_JUDGE_PROVIDER: "openai" });
    expect(resolved.mode).toBe("auto");
    expect(resolved.providers).toHaveLength(2);
    expect(resolved.problems[0]).toMatch(/expected auto, anthropic or gemini/);
  });

  it("takes a model override that has a price, and leaves out a provider whose override has none", () => {
    const priced = resolveJudgeProviders({ ...KEYS, QUARK_JUDGE_MODEL_GEMINI: "gemini-3.1-flash-lite" });
    expect(priced.providers.map((p) => p.model)).toEqual(["claude-haiku-5-5", "gemini-3.1-flash-lite"]);

    const unpriced = resolveJudgeProviders({ ...KEYS, QUARK_JUDGE_MODEL_ANTHROPIC: "claude-unpriced-9" });
    expect(unpriced.providers.map((p) => p.name)).toEqual(["gemini"]);
    expect(unpriced.problems[0]).toMatch(/QUARK_JUDGE_MODEL_ANTHROPIC names "claude-unpriced-9", which has no price/);
  });
});
