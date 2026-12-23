// What a model call costs: US dollars per million tokens, input and output, for every model the
// Kernel may be set to. These are list prices read from each vendor's own pricing page on
// PRICES_CHECKED; check them again before trusting a cost report, and move the date when you do.
//
//   Anthropic  https://platform.claude.com/docs/en/about-claude/pricing
//   Google     https://ai.google.dev/gemini-api/docs/pricing (Paid tier, Standard)
//
// A model that is not in this table cannot be priced, so the adapter refuses to call it
// (kernel/model/adapter.ts): every call the Kernel makes has an exact cost in the spend ledger.

export const PRICES_CHECKED = "2026-12-23";

export type ModelPrice = {
  input: number;
  output: number;
  // Some models charge more for a long prompt: above `promptTokens` input tokens, the whole
  // request is billed at these rates instead.
  longPrompt?: { promptTokens: number; input: number; output: number };
};

export const MODEL_PRICES: Readonly<Record<string, ModelPrice>> = {
  // Claude Haiku 5.5: $0.10 / $0.50 for prompts up to 100,000 tokens, $0.50 / $2.50 beyond.
  "claude-haiku-5-5": { input: 0.1, output: 0.5, longPrompt: { promptTokens: 100_000, input: 0.5, output: 2.5 } },
  // Gemini Flash-Lite, the stable models. Output includes thinking tokens.
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
};

export function hasPrice(model: string): boolean {
  return Object.hasOwn(MODEL_PRICES, model);
}

// What one call cost in US dollars, or null when the model is not in the table.
export function costUsd(model: string, tokens: { inputTokens: number; outputTokens: number }): number | null {
  if (!hasPrice(model)) return null;
  const price = MODEL_PRICES[model];
  const rate = price.longPrompt && tokens.inputTokens > price.longPrompt.promptTokens ? price.longPrompt : price;
  return (tokens.inputTokens * rate.input + tokens.outputTokens * rate.output) / 1_000_000;
}
