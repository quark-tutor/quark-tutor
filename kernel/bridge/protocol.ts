// Kernel <-> Cartridge typed postMessage wire protocol and runtime validators.
// Enforces docs/02-kernel-cartridge-contract.md across the null-origin iframe boundary.

export const PROTOCOL_VERSION = 1 as const;
export const MAX_STATE_BYTES = 65_536; // 64 KB cap matching 0001_kernel_foundation.sql
export const MAX_SUMMARY_CHARS = 240;
export const MAX_TELEMETRY_STRING_CHARS = 48; // enum-like tags only; never free-text PII
export const RUSH_THRESHOLD_MS = 1_200;

export type ReadingBand = "read_to" | "reads_alone" | "chapter_books" | "fluent";
export type InputMode = "talk" | "tap" | "type";
export type TurnMode = "teach" | "check" | "practice";
export type TurnOutcome = "right" | "close" | "hint" | "miss" | "dont_know" | "handoff" | "info";
export type SessionAction = "continue" | "slow_down" | "end_session";

export type SkillSlice = {
  place: "not_yet" | "working" | "done";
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
        verdict: "right" | "close" | "hint" | "not_yet" | "not_a_guess";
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

export function assertPrivacySafeBoot(boot: KernelBootPayload): void {
  for (const key of Object.keys(boot)) {
    if (FORBIDDEN_BOOT_KEYS.has(key)) {
      throw new Error(`Privacy violation: forbidden identity field "${key}" in KernelBootPayload.`);
    }
  }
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
        typeof data.payload.childAnswer === "string"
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

export function applyTurnCommit(
  store: KernelStoreState,
  commit: Extract<CartridgeToKernelMessage, { type: "cartridge:commitTurn" }>["payload"],
): { ok: boolean; revision: number; sessionAction: SessionAction; error?: string } {
  if (commit.expectedRevision !== store.revision) {
    return {
      ok: false,
      revision: store.revision,
      sessionAction: "continue",
      error: `Revision mismatch: expected ${store.revision}, got ${commit.expectedRevision}.`,
    };
  }

  const serialized = JSON.stringify(commit.nextState);
  if (new TextEncoder().encode(serialized).byteLength > MAX_STATE_BYTES) {
    return {
      ok: false,
      revision: store.revision,
      sessionAction: "continue",
      error: `State exceeds ${MAX_STATE_BYTES} byte limit.`,
    };
  }

  const ev = commit.event;
  if (!ev.parentSummary || ev.parentSummary.length > MAX_SUMMARY_CHARS) {
    return {
      ok: false,
      revision: store.revision,
      sessionAction: "continue",
      error: `parentSummary is required and must be <= ${MAX_SUMMARY_CHARS} characters.`,
    };
  }

  const telemetryError = validateTelemetry(ev.telemetry);
  if (telemetryError) {
    return { ok: false, revision: store.revision, sessionAction: "continue", error: telemetryError };
  }

  const rushed = ev.outcome !== "info" && ev.durationMs >= 0 && ev.durationMs < RUSH_THRESHOLD_MS;
  store.recentRushes = rushed ? store.recentRushes + 1 : Math.max(0, store.recentRushes - 1);
  store.revision += 1;
  store.state = commit.nextState;
  store.events.push({ ...ev, rushed, revision: store.revision });

  const sessionAction: SessionAction =
    store.recentRushes >= 4 ? "end_session" : store.recentRushes >= 2 ? "slow_down" : "continue";

  return { ok: true, revision: store.revision, sessionAction };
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

// Deterministic rule-based answer judge fallback ($0 cost, zero latency, Rule 3 safe).
// Supports natural human phrasing via contraction expansion, stop-word ignoring (preserving negations),
// and light morphological stemming against concise concept groups.
export function judgeByWordRule(acceptedAnswers: string[], childAnswer: string): "right" | "not_yet" | "not_a_guess" {
  const clean = (s: string) =>
    expandContractions(s)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

  const guess = clean(childAnswer);
  if (!guess || /^(i do not know|i dont know|idk|no idea|not sure|skip|help)$/i.test(guess)) {
    return "not_a_guess";
  }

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
