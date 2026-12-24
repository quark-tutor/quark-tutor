// Kernel <-> Cartridge typed postMessage wire protocol and runtime validators.
// Enforces docs/02-kernel-cartridge-contract.md across the null-origin iframe boundary.

export const PROTOCOL_VERSION = 1 as const;
export const MAX_STATE_BYTES = 65_536; // 64 KB cap matching 0001_kernel_foundation.sql
export const MAX_SUMMARY_CHARS = 240;
export const MAX_TELEMETRY_STRING_CHARS = 48; // enum-like tags only; never free-text PII
export const RUSH_THRESHOLD_MS = 1_200;

export type ReadingBand = "read_to" | "reads_alone" | "chapter_books" | "fluent";
export const MAX_SKILL_KEYS = 16;
export const MAX_CHILD_INPUT_CHARS = 500;

// The lists below are the same as the checks in supabase/migrations/0001_kernel_foundation.sql
// (learning_events.mode, .outcome and .input_mode, and skill_states.place).
export const INPUT_MODES = ["talk", "tap", "type"] as const;
export type InputMode = (typeof INPUT_MODES)[number];
export const TURN_MODES = ["explore", "teach", "practice", "check", "benchmark"] as const;
export type TurnMode = (typeof TURN_MODES)[number];
export const TURN_OUTCOMES = ["right", "close", "hint", "miss", "dont_know", "handoff", "info"] as const;
export type TurnOutcome = (typeof TURN_OUTCOMES)[number];
export type SessionAction = "continue" | "slow_down" | "end_session";

// What the answer judge can say of one answer. "hint" means the child answered the most recent
// clue instead of the question: thinking on the way, so the question is asked again.
export const JUDGE_VERDICTS = ["right", "close", "hint", "not_yet", "not_a_guess"] as const;
export type JudgeVerdict = (typeof JUDGE_VERDICTS)[number];

export type SkillSlice = {
  place: "not_yet" | "practicing" | "checked" | "verified";
  pKnown: number;
};

export type KernelBootPayload = {
  protocolVersion: typeof PROTOCOL_VERSION;
  cartridgeId: string;
  today: string; // YYYY-MM-DD in family timezone
  childSeed: string; // HMAC-derived per cartridge; never child_id or nickname
  familySeed: string; // HMAC-derived per cartridge; never family_id
  sharedDaysPlayed: number;
  readingBand: ReadingBand;
  ageBand: number;
  mediaOrigin?: string; // Host origin only (e.g. https://quarktutor.org) for same-origin /wall-media/ images; zero PII
  settings: Record<string, unknown>;
  skills: Record<string, SkillSlice>;
  state: Record<string, unknown>;
  revision: number;
  assignment: Record<string, unknown> | null;
};

export type InputConfig = {
  enabled: boolean;
  placeholder: string;
  submitLabel: string;
  numericOnly?: boolean;
};

export type ReadableLine = {
  id: string;
  label: string;
  text: string;
  phrases?: string[];
};

export type TelemetryMap = Record<string, number | boolean | string>;

export type LearningEventInput = {
  skillKeys: string[];
  mode: TurnMode;
  outcome: TurnOutcome;
  hintsUsed: number;
  durationMs: number;
  inputMode: InputMode;
  childInput?: string;
  parentSummary: string;
  telemetry?: TelemetryMap;
};

export type KernelToCartridgeMessage =
  | { type: "kernel:boot"; payload: KernelBootPayload }
  | { type: "kernel:childInput"; payload: { text: string; inputMode: InputMode } }
  | { type: "kernel:readProgress"; payload: { lineId: string; phraseIndex: number; playing: boolean } }
  | {
      type: "kernel:judgeResult";
      payload: {
        requestId: string;
        verdict: JudgeVerdict;
        fallbackUsed: boolean;
      };
    }
  | {
      type: "kernel:commitAck";
      payload: {
        requestId: string;
        ok: boolean;
        revision: number;
        sessionAction: SessionAction;
        error?: string;
      };
    };

export type CartridgeToKernelMessage =
  | {
      type: "cartridge:hello";
      payload: Record<string, never>;
    }
  | {
      type: "cartridge:ready";
      payload: {
        title: string;
        readableLines: ReadableLine[];
        primaryLineId: string | null;
        inputConfig: InputConfig;
      };
    }
  | {
      type: "cartridge:updateLines";
      payload: {
        readableLines: ReadableLine[];
        primaryLineId: string | null;
        inputConfig: InputConfig;
      };
    }
  | {
      type: "cartridge:judge";
      payload: {
        requestId: string;
        prompt: string;
        acceptedAnswers: string[];
        childAnswer: string;
        hintsShown: string[];
        cardText?: string; // the passage the child read, so a model judge sees what the child saw
        rubric?: string; // an optional note on what counts as right
      };
    }
  | {
      type: "cartridge:commitTurn";
      payload: {
        requestId: string;
        expectedRevision: number;
        nextState: Record<string, unknown>;
        event: LearningEventInput;
      };
    }
  | {
      type: "cartridge:completeTile";
      payload: {
        reason: "done_today" | "handoff" | "paused";
        handoffLine?: string;
        dinnerQuestion?: string;
      };
    }
  | {
      type: "cartridge:resize";
      payload: {
        height: number;
      };
    }
  | {
      type: "cartridge:securityReport";
      payload: {
        cookieBlocked: boolean;
        parentDomBlocked: boolean;
        networkFetchBlocked: boolean;
      };
    };

const FORBIDDEN_BOOT_KEYS = new Set(["nickname", "childId", "child_id", "familyId", "family_id", "email", "birthMonth", "birth_month"]);

export function normalizeMediaOrigin(origin: string | undefined | null): string | null {
  if (!origin) return null;
  const trimmed = origin.trim();
  if (!trimmed || /[\s;'"]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.origin !== trimmed) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function forbiddenKeyIn(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = forbiddenKeyIn(item);
      if (found) return found;
    }
    return null;
  }
  if (!isPlainObject(value)) return null;
  for (const [key, inner] of Object.entries(value)) {
    if (FORBIDDEN_BOOT_KEYS.has(key)) return key;
    const found = forbiddenKeyIn(inner);
    if (found) return found;
  }
  return null;
}

// No identity field anywhere the Kernel fills in: the payload itself, the family's settings and the
// assigned unit. (`state` is the Cartridge's own save, handed back as it was written.)
export function assertPrivacySafeBoot(boot: KernelBootPayload): void {
  const found = forbiddenKeyIn({ ...boot, state: null });
  if (found) throw new Error(`Privacy violation: forbidden identity field "${found}" in KernelBootPayload.`);
  if (boot.mediaOrigin !== undefined && normalizeMediaOrigin(boot.mediaOrigin) === null) {
    throw new Error(`Invalid mediaOrigin "${boot.mediaOrigin}" in KernelBootPayload (must be a bare http/https origin).`);
  }
}

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function isCartridgeMessage(data: unknown): data is CartridgeToKernelMessage {
  if (!isPlainObject(data) || typeof data.type !== "string" || !isPlainObject(data.payload)) return false;
  switch (data.type) {
    case "cartridge:hello":
      return true;
    case "cartridge:ready":
    case "cartridge:updateLines":
      return Array.isArray(data.payload.readableLines) && isPlainObject(data.payload.inputConfig);
    case "cartridge:judge":
      return (
        typeof data.payload.requestId === "string" &&
        typeof data.payload.prompt === "string" &&
        Array.isArray(data.payload.acceptedAnswers) &&
        typeof data.payload.childAnswer === "string" &&
        (data.payload.hintsShown === undefined || Array.isArray(data.payload.hintsShown)) &&
        (data.payload.cardText === undefined || typeof data.payload.cardText === "string") &&
        (data.payload.rubric === undefined || typeof data.payload.rubric === "string")
      );
    case "cartridge:commitTurn":
      return (
        typeof data.payload.requestId === "string" &&
        typeof data.payload.expectedRevision === "number" &&
        isPlainObject(data.payload.nextState) &&
        isPlainObject(data.payload.event)
      );
    case "cartridge:completeTile":
      return ["done_today", "handoff", "paused"].includes(String(data.payload.reason));
    case "cartridge:resize":
      return (
        typeof data.payload.height === "number" &&
        Number.isFinite(data.payload.height) &&
        data.payload.height > 0
      );
    case "cartridge:securityReport":
      return (
        typeof data.payload.cookieBlocked === "boolean" &&
        typeof data.payload.parentDomBlocked === "boolean" &&
        typeof data.payload.networkFetchBlocked === "boolean"
      );
    default:
      return false;
  }
}

export function validateTelemetry(telemetry: TelemetryMap | undefined): string | null {
  if (!telemetry) return null;
  const keys = Object.keys(telemetry);
  if (keys.length > 16) return "Telemetry exceeds 16 keys.";
  for (const k of keys) {
    const val = telemetry[k];
    if (typeof val === "number") {
      if (!Number.isFinite(val)) return `Telemetry key "${k}" must be a finite number.`;
    } else if (typeof val === "boolean") {
      continue;
    } else if (typeof val === "string") {
      if (val.length > MAX_TELEMETRY_STRING_CHARS || /\s{2,}/.test(val) || val.includes("@")) {
        return `Telemetry key "${k}" must be a short enum tag (<= ${MAX_TELEMETRY_STRING_CHARS} chars), not free text.`;
      }
    } else {
      return `Telemetry key "${k}" must be number, boolean, or enum tag.`;
    }
  }
  return null;
}

export type KernelStoreState = {
  revision: number;
  state: Record<string, unknown>;
  recentRushes: number;
  events: (LearningEventInput & { rushed: boolean; revision: number })[];
};

export type TurnCommit = Extract<CartridgeToKernelMessage, { type: "cartridge:commitTurn" }>["payload"];

// Everything a turn must be before it is saved, whether in the preview's own memory or in
// Postgres: null when it may be saved, otherwise the plain-words reason it may not. The payload is
// read as untrusted, because a Cartridge is.
export function turnCommitProblem(commit: TurnCommit): string | null {
  if (!isPlainObject(commit.nextState)) return "nextState must be an object.";
  let serialized: string;
  try {
    serialized = JSON.stringify(commit.nextState);
  } catch {
    return "nextState cannot be saved as JSON.";
  }
  if (new TextEncoder().encode(serialized).byteLength > MAX_STATE_BYTES) {
    return `State exceeds ${MAX_STATE_BYTES} byte limit.`;
  }

  const ev: LearningEventInput = commit.event;
  if (!isPlainObject(ev)) return "event must be an object.";
  if (typeof ev.parentSummary !== "string" || !ev.parentSummary || ev.parentSummary.length > MAX_SUMMARY_CHARS) {
    return `parentSummary is required and must be <= ${MAX_SUMMARY_CHARS} characters.`;
  }
  if (!(TURN_MODES as readonly string[]).includes(ev.mode)) return `mode must be one of: ${TURN_MODES.join(", ")}.`;
  if (!(TURN_OUTCOMES as readonly string[]).includes(ev.outcome)) {
    return `outcome must be one of: ${TURN_OUTCOMES.join(", ")}.`;
  }
  if (!(INPUT_MODES as readonly string[]).includes(ev.inputMode)) {
    return `inputMode must be one of: ${INPUT_MODES.join(", ")}.`;
  }
  if (!Number.isInteger(ev.hintsUsed) || ev.hintsUsed < 0) return "hintsUsed must be a whole number, 0 or more.";
  if (typeof ev.durationMs !== "number" || !Number.isFinite(ev.durationMs) || ev.durationMs < 0) {
    return "durationMs must be a number, 0 or more.";
  }
  if (
    !Array.isArray(ev.skillKeys) ||
    ev.skillKeys.length > MAX_SKILL_KEYS ||
    ev.skillKeys.some((key) => typeof key !== "string" || !key || key.length > 120)
  ) {
    return `skillKeys must be at most ${MAX_SKILL_KEYS} short skill keys.`;
  }
  if (ev.childInput !== undefined && typeof ev.childInput !== "string") return "childInput must be text.";
  if (ev.telemetry !== undefined && !isPlainObject(ev.telemetry)) return "telemetry must be an object.";
  return validateTelemetry(ev.telemetry);
}

// Rule 4, calm conduct on rushing. A turn answered in under RUSH_THRESHOLD_MS is rushed (a tap
// that only moves on, outcome "info", never is). The tally goes up by one for a rushed turn and
// down by one for an unrushed one: at 2 the child is asked to slow down, at 4 the session ends.
export function isRushedTurn(event: Pick<LearningEventInput, "outcome" | "durationMs">): boolean {
  return event.outcome !== "info" && event.durationMs >= 0 && event.durationMs < RUSH_THRESHOLD_MS;
}

export function nextRushCount(recentRushes: number, rushed: boolean): number {
  return rushed ? recentRushes + 1 : Math.max(0, recentRushes - 1);
}

export function sessionActionFor(recentRushes: number): SessionAction {
  return recentRushes >= 4 ? "end_session" : recentRushes >= 2 ? "slow_down" : "continue";
}

// The tally after a run of turns, oldest first: how the server reads it back from a session.
export function rushCountOf(rushedFlags: readonly boolean[]): number {
  return rushedFlags.reduce((tally, rushed) => nextRushCount(tally, rushed), 0);
}

export function applyTurnCommit(
  store: KernelStoreState,
  commit: TurnCommit,
): { ok: boolean; revision: number; sessionAction: SessionAction; error?: string } {
  if (commit.expectedRevision !== store.revision) {
    return {
      ok: false,
      revision: store.revision,
      sessionAction: "continue",
      error: `Revision mismatch: expected ${store.revision}, got ${commit.expectedRevision}.`,
    };
  }

  const problem = turnCommitProblem(commit);
  if (problem) {
    return { ok: false, revision: store.revision, sessionAction: "continue", error: problem };
  }

  const ev = commit.event;
  const rushed = isRushedTurn(ev);
  store.recentRushes = nextRushCount(store.recentRushes, rushed);
  store.revision += 1;
  store.state = commit.nextState;
  store.events.push({ ...ev, rushed, revision: store.revision });

  return { ok: true, revision: store.revision, sessionAction: sessionActionFor(store.recentRushes) };
}

const JUDGE_STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "onto", "would", "could", "should",
  "are", "was", "were", "been", "have", "has", "had", "its", "their", "your", "our", "his", "her",
  "they", "them", "you", "just", "very", "because", "about", "then", "there", "than", "when",
  "what", "will", "can", "all", "one", "two", "gets", "get", "got", "make", "makes", "made",
]);

function expandContractions(raw: string): string {
  return raw
    .replace(/['’]/g, "'")
    .replace(/\bcan't\b/gi, "cannot")
    .replace(/\bwon't\b/gi, "will not")
    .replace(/\bdon't\b/gi, "do not")
    .replace(/\bdoesn't\b/gi, "does not")
    .replace(/\bdidn't\b/gi, "did not")
    .replace(/\bisn't\b/gi, "is not")
    .replace(/\baren't\b/gi, "are not")
    .replace(/\bwasn't\b/gi, "was not")
    .replace(/\bweren't\b/gi, "were not")
    .replace(/\bcouldn't\b/gi, "could not")
    .replace(/\bwouldn't\b/gi, "would not")
    .replace(/\bshouldn't\b/gi, "should not")
    .replace(/\bit's\b/gi, "it is")
    .replace(/\bthat's\b/gi, "that is")
    .replace(/\bthey're\b/gi, "they are");
}

function stemWord(word: string): string {
  if (/^\d+$/.test(word) || word.length <= 3) return word;
  let w = word;
  if (w.endsWith("ies") && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith("ing") && w.length > 5) {
    w = w.slice(0, -3);
    if (w.length >= 3 && w[w.length - 1] === w[w.length - 2] && !/[lsz]$/.test(w)) {
      w = w.slice(0, -1);
    }
    return w;
  }
  if (w.endsWith("ed") && w.length > 4) {
    w = w.slice(0, -2);
    if (w.length >= 3 && w[w.length - 1] === w[w.length - 2] && !/[lsz]$/.test(w)) {
      w = w.slice(0, -1);
    }
    return w;
  }
  if (w.endsWith("es") && w.length > 4 && /(sh|ch|x|z|s)es$/.test(w)) {
    return w.slice(0, -2);
  }
  if (w.endsWith("s") && w.length > 3 && !/(ss|us|is)$/.test(w)) {
    w = w.slice(0, -1);
  }
  if (w.endsWith("e") && w.length > 4 && !/(ee|oe|ye)$/.test(w)) {
    w = w.slice(0, -1);
  }
  return w;
}

function cleanAnswer(raw: string): string {
  return expandContractions(raw)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// A blank, or "I don't know" in its plainest forms: no attempt at the question. Decided by rule
// before any model is asked, so it costs no tokens.
export function isObviousNonGuess(childAnswer: string): boolean {
  const guess = cleanAnswer(childAnswer);
  return !guess || /^(i do not know|i dont know|idk|no idea|not sure|skip|help)$/i.test(guess);
}

// Deterministic rule-based answer judge fallback ($0 cost, zero latency, Rule 3 safe).
// Supports natural human phrasing via contraction expansion, stop-word ignoring (preserving negations),
// and light morphological stemming against concise concept groups.
export function judgeByWordRule(acceptedAnswers: string[], childAnswer: string): "right" | "not_yet" | "not_a_guess" {
  const clean = cleanAnswer;

  if (isObviousNonGuess(childAnswer)) {
    return "not_a_guess";
  }
  const guess = clean(childAnswer);

  const rawGuessTokens = guess.split(" ");
  const guessTokenSet = new Set<string>(rawGuessTokens);
  for (const tok of rawGuessTokens) {
    guessTokenSet.add(stemWord(tok));
  }

  for (const ans of acceptedAnswers) {
    const target = clean(ans);
    if (!target) continue;
    if (guess === target) return "right";

    const targetTokens = target
      .split(" ")
      .filter((w) => (w.length > 2 || /^\d+$/.test(w) || w === "no" || w === "3d") && !JUDGE_STOP_WORDS.has(w));
    if (targetTokens.length === 0) continue;

    const matched = targetTokens.every((w) => guessTokenSet.has(w) || guessTokenSet.has(stemWord(w)));
    if (matched) {
      return "right";
    }
  }
  return "not_yet";
}
