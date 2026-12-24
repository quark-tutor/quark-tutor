"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { injectMediaOriginCsp, WALL_CARTRIDGES } from "@/cartridges/wall-cartridges";
import { composeDailyWall } from "@/kernel/planner/wall-composer";
import type { WallTile } from "@/kernel/planner/wall-loader";
import {
  applyTurnCommit,
  assertPrivacySafeBoot,
  isCartridgeMessage,
  isRushedTurn,
  JUDGE_VERDICTS,
  judgeByWordRule,
  nextRushCount,
  PROTOCOL_VERSION,
  type CartridgeToKernelMessage,
  type InputConfig,
  type JudgeVerdict,
  type KernelBootPayload,
  type KernelStoreState,
  type KernelToCartridgeMessage,
  type ReadableLine,
  type SessionAction,
  type TurnCommit,
} from "@/kernel/bridge/protocol";
import { toSsmlWithHawaiianIpa } from "@/kernel/speech/pronunciation";
import type { OnDeviceModelKey } from "@/kernel/speech/webgpu-stt-worker";
import styles from "./kernel.module.css";

const SAMPLE_RATE = 16_000;
const MAX_HOLD_MS = 30_000;
const DEFAULT_FRAME_HEIGHT = 520;
const MIN_FRAME_HEIGHT = 320;
const MAX_FRAME_HEIGHT = 2_400;
// The server's judge answers within 3 seconds; past this the word rule judges in the browser instead.
const JUDGE_CLIENT_TIMEOUT_MS = 6_000;

// Rule 4, calm conduct on rushing: the two lines the Kernel says, and nothing sharper.
const SLOW_DOWN_LINE = "Take your time and think it through before answering.";
const SESSION_PAUSED_LINE = "That's a good place to pause for now. Come back when you're ready to take your time.";

type JudgePayload = Extract<CartridgeToKernelMessage, { type: "cartridge:judge" }>["payload"];
type JudgeSource = "anthropic" | "gemini" | "word-rule";
type JudgeReply = { verdict: JudgeVerdict; fallbackUsed: boolean; source: JudgeSource };

function isJudgeReply(data: unknown): data is JudgeReply {
  const d = data as Partial<JudgeReply> | null;
  return (
    typeof d === "object" &&
    d !== null &&
    (JUDGE_VERDICTS as readonly string[]).includes(String(d.verdict)) &&
    typeof d.fallbackUsed === "boolean" &&
    (d.source === "anthropic" || d.source === "gemini" || d.source === "word-rule")
  );
}

// Said on a paired screen when a tile, or the whole wall, cannot be had just now.
const TILE_UNAVAILABLE_LINE = "This one isn't ready right now. Pick another tile.";
const WALL_UNAVAILABLE_LINE = "The wall isn't ready right now. Try again in a little while.";
const WALL_EMPTY_LINE = "There is nothing on the wall today.";

// What the server says this screen's wall is:
//   preview      not a paired device: the showcase tiles built into this page
//   paired       today's wall for this device's child, composed by the server
//   unavailable  a paired device whose wall cannot be reached. It never falls back to the showcase,
//                which knows nothing of what this family's guardians allow.
type Wall = { kind: "preview" } | { kind: "paired"; today: string; tiles: WallTile[] } | { kind: "unavailable" };

// Remembers that this browser was paired, for when the server cannot be asked. No id, no name.
const PAIRED_MARK = "quark_paired_screen";
function markedPaired(set?: boolean): boolean {
  try {
    if (set === true) localStorage.setItem(PAIRED_MARK, "1");
    if (set === false) localStorage.removeItem(PAIRED_MARK);
    return localStorage.getItem(PAIRED_MARK) === "1";
  } catch {
    return false;
  }
}

async function fetchWall(): Promise<Wall> {
  try {
    const res = await fetch("/api/kernel/wall", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const data = (await res.json()) as { paired?: boolean; today?: string; tiles?: WallTile[] };
    if (data.paired === false) {
      markedPaired(false);
      return { kind: "preview" };
    }
    if (data.paired === true) {
      markedPaired(true);
      return res.ok && typeof data.today === "string" && Array.isArray(data.tiles)
        ? { kind: "paired", today: data.today, tiles: data.tiles }
        : { kind: "unavailable" };
    }
  } catch {
    // no answer: settled below
  }
  return markedPaired() ? { kind: "unavailable" } : { kind: "preview" };
}

// Today on this device's own clock, as YYYY-MM-DD.
function deviceToday(): string {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

type SttEngineChoice = "moonshine-base" | "whisper-base" | "whisper-turbo" | "google-chirp3";

type BenchRow = {
  engine: string;
  location: string;
  transcript: string;
  latencyMs: number | null;
  cost100kKidsPerMonth: string;
  status: "ok" | "running" | "skipped" | "error";
};

function resampleAudio(chunks: Float32Array[], sourceRate: number): { float32: Float32Array; int16Buffer: ArrayBuffer } {
  const totalLen = chunks.reduce((n, c) => n + c.length, 0);
  const joined = new Float32Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }
  const step = sourceRate / SAMPLE_RATE;
  const outSamples = Math.floor(totalLen / step);
  const float32 = new Float32Array(outSamples);
  const int16Buffer = new ArrayBuffer(outSamples * 2);
  const view = new DataView(int16Buffer);

  for (let i = 0; i < outSamples; i++) {
    const from = Math.floor(i * step);
    const to = Math.min(totalLen, Math.max(from + 1, Math.floor((i + 1) * step)));
    let sum = 0;
    for (let j = from; j < to; j++) sum += joined[j];
    const v = Math.max(-1, Math.min(1, sum / (to - from)));
    float32[i] = v;
    view.setInt16(i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return { float32, int16Buffer };
}

export function KernelShell() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [enabledIds, setEnabledIds] = useState<Record<string, boolean>>({
    look: true,
    wonder: true,
    listen: true,
    world: true,
    story: true,
    boat: true,
  });
  const [showLab, setShowLab] = useState<boolean>(false);
  const [mediaOrigin, setMediaOrigin] = useState<string>("");
  const [speechStatus, setSpeechStatus] = useState<{
    cloudSpeechAllowed: boolean;
    googleConfigured: boolean;
    groqConfigured: boolean;
    tutorVoice: string;
  }>({
    cloudSpeechAllowed: true,
    googleConfigured: false,
    groqConfigured: false,
    tutorVoice: "en-US-Chirp3-HD-Sulafat",
  });

  // Cartridge bridge state
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const storesRef = useRef<Record<string, KernelStoreState>>({});
  const [storeSnapshot, setStoreSnapshot] = useState<KernelStoreState>({
    revision: 0,
    state: {},
    recentRushes: 0,
    events: [],
  });
  const [lines, setLines] = useState<ReadableLine[]>([]);
  const [selectedLineId, setSelectedLineId] = useState<string>("");
  const [inputConfig, setInputConfig] = useState<InputConfig>({
    enabled: true,
    placeholder: "Hold Talk to speak, or type your answer...",
    submitLabel: "That's my answer",
  });
  const [draftAnswer, setDraftAnswer] = useState<string>("");
  const [lastInputMode, setLastInputMode] = useState<"talk" | "type">("type");
  const [notice, setNotice] = useState<string | null>(null);
  const [securityReport, setSecurityReport] = useState<string | null>(null);
  const [frameHeight, setFrameHeight] = useState<number>(DEFAULT_FRAME_HEIGHT);

  // Answer judge: one answer is with the judge at a time. The last source is shown in the lab only.
  const [judging, setJudging] = useState<boolean>(false);
  const [lastJudge, setLastJudge] = useState<(JudgeReply & { ms: number }) | null>(null);
  // Set when rushing ends the session: no tile opens again until the page is loaded afresh.
  const [sessionPaused, setSessionPaused] = useState<boolean>(false);

  // Paired-device persistence. An unpaired screen (the public preview) keeps every turn in
  // `storesRef` and never calls /api/kernel/turn.
  // `wall` is null until the page is open, and on a screen that was paired before, until the
  // server has answered: tiles the family may have turned off are never drawn meanwhile.
  const [wall, setWall] = useState<Wall | null>(null);
  const [todayIso, setTodayIso] = useState<string>("1970-01-01"); // the device's own date, set once the page is open
  const wallProbeRef = useRef<Promise<Wall> | null>(null);
  const assignmentIdsRef = useRef<Record<string, string>>({});
  const sessionIdRef = useRef<string | null>(null);
  const persistedRef = useRef<Record<string, boolean>>({});
  const bootCacheRef = useRef<{ key: string; boot: Promise<KernelBootPayload | null>; sending: boolean } | null>(null);
  const commitChainRef = useRef<Promise<void>>(Promise.resolve());
  const activeIdRef = useRef<string | null>(null);
  const openSeqRef = useRef<number>(0);
  const completedTilesRef = useRef<Set<string>>(new Set());
  const dailyWallIdsRef = useRef<string[]>([]);

  // Read-Along state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const readAbortRef = useRef<boolean>(false);
  const [readingState, setReadingState] = useState<"idle" | "loading" | "playing">("idle");
  const [useHawaiianIpa, setUseHawaiianIpa] = useState<boolean>(true);

  // Hold-to-Talk & On-Device WebGPU Worker state
  const workerRef = useRef<Worker | null>(null);
  const pendingWorkerCallbacks = useRef<
    Map<string, (res: { ok: boolean; text?: string; elapsedMs?: number; backend?: string; error?: string }) => void>
  >(new Map());
  const [primaryStt, setPrimaryStt] = useState<SttEngineChoice>("moonshine-base");
  const [compareAllStt, setCompareAllStt] = useState<boolean>(true);
  const [workerStatus, setWorkerStatus] = useState<string>("Not loaded yet (downloads ~60 MB once, cached in browser)");
  const [talkPhase, setTalkPhase] = useState<"idle" | "listening" | "transcribing">("idle");
  const [benchRows, setBenchRows] = useState<BenchRow[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const recordingRef = useRef<{
    stream: MediaStream;
    source: MediaStreamAudioSourceNode;
    node: ScriptProcessorNode;
    chunks: Float32Array[];
    rate: number;
  } | null>(null);
  const heldRef = useRef<boolean>(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeCartridge = WALL_CARTRIDGES.find((c) => c.id === activeId) ?? null;
  const paired = wall?.kind === "paired";
  // The tiles on the wall. A paired screen shows exactly the server's list; the preview rotates the
  // six showcase tiles by the device's date. The lab's lineup boxes can hide a tile in either.
  const wallTiles: { cartridgeId: string; word: string; tagline: string; done: boolean }[] =
    wall?.kind === "unavailable"
      ? []
      : wall?.kind === "paired"
        ? wall.tiles
            .filter((tile) => enabledIds[tile.cartridgeId] !== false && WALL_CARTRIDGES.some((c) => c.id === tile.cartridgeId))
            .map((tile) => ({ ...tile, done: tile.status === "done" }))
        : composeDailyWall(
            WALL_CARTRIDGES.map((c) => ({ cartridgeId: c.id, label: c.word, enabled: Boolean(enabledIds[c.id]) })),
            todayIso,
            new Map(),
            {},
          ).map((tile) => ({
            cartridgeId: tile.cartridgeId,
            word: tile.label,
            tagline: WALL_CARTRIDGES.find((c) => c.id === tile.cartridgeId)?.tagline ?? "",
            done: false,
          }));
  dailyWallIdsRef.current = wallTiles.map((tile) => tile.cartridgeId);
  const wallNotice =
    wall?.kind === "unavailable" ? WALL_UNAVAILABLE_LINE : wall?.kind === "paired" && wallTiles.length === 0 ? WALL_EMPTY_LINE : null;

  function sendToCartridge(msg: KernelToCartridgeMessage) {
    iframeRef.current?.contentWindow?.postMessage(msg, "*");
  }

  // Lab stays completely hidden unless `?lab=1` is in the URL, keeping the child screen 100% distraction-free.
  useEffect(() => {
    setMediaOrigin(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    setShowLab(params.get("lab") === "1");
    void fetch("/api/speech/status")
      .then((r) => r.json())
      .then((d) => setSpeechStatus(d))
      .catch(() => undefined);

    // Is this screen a paired device, and what is on its wall today? One small request; an unpaired
    // screen never asks again.
    setTodayIso(deviceToday());
    if (!markedPaired()) setWall({ kind: "preview" });
    void loadWall();

    // A paired child who leaves the page ends the session ("child_left").
    const onPageHide = () => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) return;
      sessionIdRef.current = null;
      navigator.sendBeacon(
        "/api/kernel/session",
        new Blob([JSON.stringify({ action: "end", sessionId, reason: "child_left" })], { type: "application/json" }),
      );
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  // Initialize On-Device WebGPU STT Worker
  useEffect(() => {
    const worker = new Worker(new URL("../kernel/speech/webgpu-stt-worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;

    worker.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        requestId?: string;
        modelKey?: string;
        backend?: string;
        percent?: number;
        text?: string;
        elapsedMs?: number;
        error?: string;
      };
      if (msg.type === "worker:progress") {
        setWorkerStatus(`Downloading ${msg.modelKey} (${msg.backend}): ${msg.percent}%`);
        return;
      }
      if (msg.type === "worker:warmed" && msg.requestId) {
        setWorkerStatus(`Ready: ${msg.modelKey} on ${msg.backend?.toUpperCase()} (warmed in ${msg.elapsedMs} ms)`);
        pendingWorkerCallbacks.current.get(msg.requestId)?.({ ok: true, elapsedMs: msg.elapsedMs, backend: msg.backend });
        pendingWorkerCallbacks.current.delete(msg.requestId);
        return;
      }
      if (msg.type === "worker:transcript" && msg.requestId) {
        setWorkerStatus(`Ready: ${msg.modelKey} on ${msg.backend?.toUpperCase()}`);
        pendingWorkerCallbacks.current.get(msg.requestId)?.({
          ok: true,
          text: msg.text,
          elapsedMs: msg.elapsedMs,
          backend: msg.backend,
        });
        pendingWorkerCallbacks.current.delete(msg.requestId);
        return;
      }
      if (msg.type === "worker:error" && msg.requestId) {
        setWorkerStatus(`Error: ${msg.error}`);
        pendingWorkerCallbacks.current.get(msg.requestId)?.({ ok: false, error: msg.error });
        pendingWorkerCallbacks.current.delete(msg.requestId);
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // Listen to strictly typed Cartridge -> Kernel postMessage calls
  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      if (!isCartridgeMessage(ev.data)) return;
      const msg = ev.data;

      if (msg.type === "cartridge:hello") {
        handleIframeLoad();
        return;
      }

      if (msg.type === "cartridge:ready" || msg.type === "cartridge:updateLines") {
        setLines(msg.payload.readableLines);
        setSelectedLineId(msg.payload.primaryLineId ?? msg.payload.readableLines[0]?.id ?? "");
        setInputConfig(msg.payload.inputConfig);
      }

      if (msg.type === "cartridge:judge" && activeId) {
        void judgeForCartridge(activeId, msg.payload);
      }

      if (msg.type === "cartridge:commitTurn" && activeId) {
        if (persistedRef.current[activeId]) {
          // One Cartridge's turns are saved in the order it sent them.
          const forId = activeId;
          const commit = msg.payload;
          commitChainRef.current = commitChainRef.current.then(() => commitPersisted(forId, commit)).catch(() => undefined);
        } else {
          commitLocal(activeId, msg.payload);
        }
      }

      if (msg.type === "cartridge:completeTile") {
        stopReadAlong();
        if (msg.payload.handoffLine) {
          setNotice(`Handoff for Home: ${msg.payload.handoffLine}`);
        }
        if (msg.payload.reason === "done_today") {
          if (activeId) completedTilesRef.current.add(activeId);
          endSessionIfWallDone();
          setActiveId(null);
        }
      }

      if (msg.type === "cartridge:resize") {
        const clamped = Math.max(MIN_FRAME_HEIGHT, Math.min(MAX_FRAME_HEIGHT, Math.ceil(msg.payload.height)));
        setFrameHeight(clamped);
        return;
      }

      if (msg.type === "cartridge:securityReport") {
        const r = msg.payload;
        setSecurityReport(
          `Verified inside iframe: Cookies blocked=${r.cookieBlocked}, Parent DOM blocked=${r.parentDomBlocked}, Network fetch blocked=${r.networkFetchBlocked}`,
        );
      }
    }

    window.addEventListener("message", onMessage);
    activeIdRef.current = activeId;
    openSeqRef.current += 1;
    setJudging(false);
    if (activeId) {
      setFrameHeight(DEFAULT_FRAME_HEIGHT);
      handleIframeLoad();
    } else if (paired) {
      // Back on the wall: ask again, once the last turn is saved, so "Done" and the tiles are current.
      void commitChainRef.current.then(loadWall);
    }
    return () => window.removeEventListener("message", onMessage);
  }, [activeId]);

  function loadWall(): Promise<Wall> {
    const asked = fetchWall();
    wallProbeRef.current = asked;
    void asked.then((answer) => {
      if (wallProbeRef.current !== asked) return;
      // A wall already on the screen stays when a refresh of it fails; every tile is checked again
      // by the server when it is opened.
      setWall((shown) => (answer.kind === "unavailable" && shown?.kind === "paired" ? shown : answer));
    });
    return asked;
  }

  function showStore(store: KernelStoreState) {
    setStoreSnapshot({
      revision: store.revision,
      state: { ...store.state },
      recentRushes: store.recentRushes,
      events: [...store.events],
    });
  }

  // The preview's own boot payload: demo seeds and this page's in-memory state.
  function previewBoot(cartridgeId: string, store: KernelStoreState): KernelBootPayload {
    return {
      protocolVersion: PROTOCOL_VERSION,
      cartridgeId,
      today: deviceToday(),
      childSeed: `hmac-child-${cartridgeId}-demo`,
      familySeed: `hmac-family-${cartridgeId}-demo`,
      sharedDaysPlayed: 1,
      readingBand: "chapter_books",
      ageBand: 9,
      settings: {},
      skills: {
        "math.times-3-4": { place: "practicing", pKnown: 0.45 },
        "science.engineering.optics": { place: "practicing", pKnown: 0.3 },
      },
      state: store.state,
      revision: store.revision,
      assignment: null,
    };
  }

  // A paired device's boot payload: today's unit, the saved state, the child's skills and the
  // per-Cartridge seeds, from the server. Null when the server will not or cannot boot it: a
  // guardian has turned it off since the wall was drawn, or the server is out of reach.
  async function persistedBoot(cartridgeId: string): Promise<KernelBootPayload | null> {
    try {
      const res = await fetch("/api/kernel/session", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ cartridgeId }),
        cache: "no-store",
      });
      const data = (await res.json()) as { paired?: boolean; sessionId?: string; boot?: KernelBootPayload };
      if (!res.ok || data.paired !== true || typeof data.sessionId !== "string" || !data.boot) return null;
      sessionIdRef.current = data.sessionId;
      return data.boot;
    } catch {
      return null;
    }
  }

  // Null on a paired screen whose tile cannot be opened: the showcase card is never shown instead.
  async function bootFor(cartridgeId: string): Promise<KernelBootPayload | null> {
    const store = (storesRef.current[cartridgeId] ??= { revision: 0, state: {}, recentRushes: 0, events: [] });
    const known = await (wallProbeRef.current ?? loadWall());
    persistedRef.current[cartridgeId] = known.kind !== "preview";
    if (known.kind === "preview") return previewBoot(cartridgeId, store);
    const saved = known.kind === "paired" ? await persistedBoot(cartridgeId) : null;
    if (!saved) return null;
    // The assignment these turns belong to, for as long as this card is open.
    const assignmentId = saved.assignment?.assignmentId;
    if (typeof assignmentId === "string") assignmentIdsRef.current[cartridgeId] = assignmentId;
    else delete assignmentIdsRef.current[cartridgeId];
    // The page's own copy mirrors what the server holds, for the wall's badges and the lab.
    store.revision = saved.revision;
    store.state = saved.state;
    return saved;
  }

  function handleIframeLoad() {
    const cartridgeId = activeId;
    if (!cartridgeId) return;
    stopReadAlong();
    setNotice(null);
    setSecurityReport(null);

    // A Cartridge says hello until it is booted. Every hello of one opening is answered from one
    // boot, so a paired screen asks the server once.
    const key = `${cartridgeId}#${openSeqRef.current}`;
    if (bootCacheRef.current?.key !== key) bootCacheRef.current = { key, boot: bootFor(cartridgeId), sending: false };
    const pending = bootCacheRef.current;
    if (pending.sending) return;
    pending.sending = true;
    void pending.boot
      .then((bootPayload) => {
        if (activeIdRef.current !== cartridgeId || bootCacheRef.current !== pending) return;
        if (!bootPayload) {
          setActiveId(null);
          setNotice(TILE_UNAVAILABLE_LINE);
          return;
        }
        // The page's copy is what was last saved, so a Cartridge that reloads picks up from there.
        const store = (storesRef.current[cartridgeId] ??= { revision: 0, state: {}, recentRushes: 0, events: [] });
        showStore(store);
        const boot: KernelBootPayload = {
          ...bootPayload,
          state: store.state,
          revision: store.revision,
          mediaOrigin: mediaOrigin || window.location.origin,
        };
        assertPrivacySafeBoot(boot);
        sendToCartridge({ type: "kernel:boot", payload: boot });
      })
      .finally(() => {
        pending.sending = false;
      });
  }

  // Ask the server's judge; if it cannot be reached, the word rule judges here in the browser.
  // Only the six fields the judge needs are sent, whatever else a Cartridge put in its message.
  async function judgeForCartridge(cartridgeId: string, payload: JudgePayload) {
    const opening = openSeqRef.current;
    setJudging(true);
    const began = performance.now();
    let reply: JudgeReply | null = null;
    try {
      const res = await fetch("/api/kernel/judge", {
        method: "POST",
        headers: JSON_HEADERS,
        cache: "no-store",
        signal: AbortSignal.timeout(JUDGE_CLIENT_TIMEOUT_MS),
        body: JSON.stringify({
          prompt: payload.prompt,
          acceptedAnswers: payload.acceptedAnswers,
          childAnswer: payload.childAnswer,
          hintsShown: payload.hintsShown ?? [],
          cardText: payload.cardText,
          rubric: payload.rubric,
        }),
      });
      const data: unknown = res.ok ? await res.json() : null;
      if (isJudgeReply(data)) reply = data;
    } catch {
      // offline, or too slow: the word rule below
    }
    reply ??= {
      verdict: judgeByWordRule(payload.acceptedAnswers, payload.childAnswer),
      fallbackUsed: true,
      source: "word-rule",
    };
    setLastJudge({ ...reply, ms: Math.round(performance.now() - began) });
    if (activeIdRef.current !== cartridgeId || openSeqRef.current !== opening) return; // the child went back to the wall
    setJudging(false);
    sendToCartridge({
      type: "kernel:judgeResult",
      payload: { requestId: payload.requestId, verdict: reply.verdict, fallbackUsed: reply.fallbackUsed },
    });
  }

  // Rule 4: a calm word at two rushed answers, and a calm end at four. No scolding either way.
  function applySessionAction(action: SessionAction) {
    if (action === "slow_down") {
      setNotice(SLOW_DOWN_LINE);
    } else if (action === "end_session") {
      stopReadAlong();
      sessionIdRef.current = null; // the server has already closed it, as "rushing"
      setSessionPaused(true);
      setActiveId(null);
    }
  }

  function ackCommit(
    cartridgeId: string,
    requestId: string,
    result: { ok: boolean; revision: number; sessionAction: SessionAction; error?: string },
  ) {
    if (activeIdRef.current === cartridgeId) {
      sendToCartridge({
        type: "kernel:commitAck",
        payload: { requestId, ok: result.ok, revision: result.revision, sessionAction: result.sessionAction, error: result.error },
      });
    }
    if (result.ok) applySessionAction(result.sessionAction);
  }

  // The preview: the turn is kept in this page's memory, by the same rules the server applies.
  function commitLocal(cartridgeId: string, commit: TurnCommit) {
    const store = (storesRef.current[cartridgeId] ??= { revision: 0, state: {}, recentRushes: 0, events: [] });
    const result = applyTurnCommit(store, commit);
    showStore(store);
    ackCommit(cartridgeId, commit.requestId, result);
  }

  // A paired device: the turn is saved by the server, for this device's child.
  async function commitPersisted(cartridgeId: string, commit: TurnCommit) {
    const store = (storesRef.current[cartridgeId] ??= { revision: 0, state: {}, recentRushes: 0, events: [] });
    // No open session (the page came back after the child left it): start or resume one first.
    if (!sessionIdRef.current) await persistedBoot(cartridgeId);
    const sessionId = sessionIdRef.current;
    if (!sessionId) {
      return ackCommit(cartridgeId, commit.requestId, { ok: false, revision: store.revision, sessionAction: "continue", error: "No open session." });
    }

    type Saved = { ok?: boolean; revision?: number; sessionAction?: SessionAction; code?: string; error?: string };
    let status = 0;
    let saved: Saved | null = null;
    try {
      const res = await fetch("/api/kernel/turn", {
        method: "POST",
        headers: JSON_HEADERS,
        cache: "no-store",
        body: JSON.stringify({
          sessionId,
          cartridgeId,
          assignmentId: assignmentIdsRef.current[cartridgeId],
          requestId: commit.requestId,
          // A turn sent before the last one was acknowledged still follows it.
          expectedRevision: Math.max(commit.expectedRevision, store.revision),
          nextState: commit.nextState,
          event: commit.event,
        }),
      });
      status = res.status;
      saved = (await res.json()) as Saved;
    } catch {
      // out of reach: the turn is not saved, and the Cartridge is told so
    }

    if (status === 200 && saved?.ok === true && typeof saved.revision === "number") {
      const rushed = isRushedTurn(commit.event);
      store.revision = saved.revision;
      store.state = commit.nextState;
      store.recentRushes = nextRushCount(store.recentRushes, rushed);
      store.events.push({ ...commit.event, rushed, revision: saved.revision });
      if (activeIdRef.current === cartridgeId) showStore(store);
      return ackCommit(cartridgeId, commit.requestId, { ok: true, revision: saved.revision, sessionAction: saved.sessionAction ?? "continue" });
    }

    ackCommit(cartridgeId, commit.requestId, {
      ok: false,
      revision: typeof saved?.revision === "number" ? saved.revision : store.revision,
      sessionAction: "continue",
      error: saved?.error ?? "The turn could not be saved.",
    });
    // The saved state moved on without this page (another screen, say): start again from it.
    if (status === 409 && saved?.code === "revision_mismatch" && activeIdRef.current === cartridgeId) {
      bootCacheRef.current = null;
      openSeqRef.current += 1;
      handleIframeLoad();
    }
  }

  // A paired child who has finished every tile on today's wall ends the session ("done_today").
  function endSessionIfWallDone() {
    const sessionId = sessionIdRef.current;
    if (!sessionId || !dailyWallIdsRef.current.every((id) => completedTilesRef.current.has(id))) return;
    sessionIdRef.current = null;
    void fetch("/api/kernel/session", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ action: "end", sessionId, reason: "done_today" }),
      keepalive: true,
    }).catch(() => undefined);
  }

  // Calm Read-Aloud: single continuous MP3 started synchronously inside the tap gesture
  // (matching Quark v1's iPad Safari audio unlock), keeping the card text completely still like a printed page.
  function stopReadAlong() {
    readAbortRef.current = true;
    const a = audioRef.current;
    if (a) {
      a.ontimeupdate = null;
      a.onloadedmetadata = null;
      a.ondurationchange = null;
      a.onplaying = null;
      a.onended = null;
      a.onerror = null;
      a.pause();
    }
    setReadingState("idle");
  }

  function toggleReadAlong(customText?: string, customLineId?: string) {
    if (readingState !== "idle") {
      stopReadAlong();
      return;
    }

    const lineId = customLineId ?? selectedLineId;
    const lineObj = lines.find((l) => l.id === lineId) ?? lines[0];
    const fullText = (customText ?? lineObj?.text ?? "").trim();
    const audio = audioRef.current;
    if (!fullText || !audio) return;

    readAbortRef.current = false;
    setNotice(null);

    const url = `/api/speech/say?text=${encodeURIComponent(fullText)}&ipa=${useHawaiianIpa ? "1" : "0"}`;
    if (audio.getAttribute("src") !== url) {
      audio.src = url;
    } else {
      audio.currentTime = 0;
    }

    setReadingState("loading");

    audio.onplaying = () => {
      if (!readAbortRef.current) {
        setReadingState("playing");
      }
    };
    audio.onended = () => stopReadAlong();
    audio.onerror = () => {
      stopReadAlong();
      setNotice(
        !speechStatus.cloudSpeechAllowed
          ? "Cloud read-aloud is paused on this public preview to keep costs zero. On-device Hold-to-Talk still works in your browser."
          : "Read aloud could not load audio—check your local Google Cloud speech credentials.",
      );
    };

    // Must execute synchronously inside the click handler so iPad Safari unlocks audio playback!
    void audio.play().catch(() => {
      stopReadAlong();
      setNotice("Audio playback was blocked or failed to load.");
    });
  }

  function runOnDeviceWorker(modelKey: OnDeviceModelKey, samples: Float32Array) {
    return new Promise<{ ok: boolean; text?: string; elapsedMs?: number; backend?: string; error?: string }>((resolve) => {
      if (!workerRef.current) {
        resolve({ ok: false, error: "Worker unavailable" });
        return;
      }
      const requestId = `${modelKey}-${Date.now()}-${Math.random()}`;
      pendingWorkerCallbacks.current.set(requestId, resolve);
      workerRef.current.postMessage({ type: "transcribe", requestId, modelKey, samples: samples.slice(0) });
    });
  }

  function warmupOnDeviceModel(modelKey: OnDeviceModelKey) {
    if (!workerRef.current) return;
    const requestId = `warm-${modelKey}-${Date.now()}`;
    setWorkerStatus(`Warming up ${modelKey}...`);
    pendingWorkerCallbacks.current.set(requestId, () => undefined);
    workerRef.current.postMessage({ type: "warmup", requestId, modelKey });
  }

  async function runCloudStt(provider: "whisper-turbo" | "google-chirp3", int16Buffer: ArrayBuffer) {
    const t0 = performance.now();
    const res = await fetch(`/api/speech/hear?provider=${provider}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: int16Buffer,
    }).catch(() => null);
    const totalMs = Math.round(performance.now() - t0);
    if (!res || !res.ok) {
      const err = (await res?.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, error: err?.error ?? "Unavailable", elapsedMs: totalMs };
    }
    const data = (await res.json()) as { text?: string; serverMs?: number };
    return { ok: true, text: data.text ?? "", elapsedMs: totalMs };
  }

  function stopMicCapture() {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    const r = recordingRef.current;
    recordingRef.current = null;
    if (!r) return null;
    r.node.onaudioprocess = null;
    r.source.disconnect();
    r.node.disconnect();
    for (const t of r.stream.getTracks()) t.stop();
    return r;
  }

  async function handleTalkPress(e: PointerEvent<HTMLButtonElement>) {
    if (!inputConfig.enabled || talkPhase !== "idle") return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // fallback to pointerup
    }
    stopReadAlong();
    heldRef.current = true;
    setNotice(null);

    audioCtxRef.current ??= new AudioContext();
    const ctx = audioCtxRef.current;
    void ctx.resume();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      setNotice("Microphone permission refused (on iPad, be sure to open the https:// address from npm run dev:ipad).");
      return;
    }

    if (!heldRef.current) {
      for (const t of stream.getTracks()) t.stop();
      setNotice("Keep holding the Talk button while you speak, then let go.");
      return;
    }

    await ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const node = ctx.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    node.onaudioprocess = (ev) => chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
    source.connect(node);
    node.connect(ctx.destination);
    recordingRef.current = { stream, source, node, chunks, rate: ctx.sampleRate };
    holdTimerRef.current = setTimeout(() => void handleTalkRelease(), MAX_HOLD_MS);
    setTalkPhase("listening");
  }

  async function handleTalkRelease() {
    heldRef.current = false;
    const rec = stopMicCapture();
    if (!rec) return;

    const { float32, int16Buffer } = resampleAudio(rec.chunks, rec.rate);
    if (float32.length < SAMPLE_RATE * 0.3) {
      setTalkPhase("idle");
      setNotice("Keep holding the Talk button while you speak.");
      return;
    }

    setTalkPhase("transcribing");

    if (!compareAllStt) {
      let heard = "";
      if (primaryStt === "moonshine-base" || primaryStt === "whisper-base") {
        const out = await runOnDeviceWorker(primaryStt, float32);
        heard = out.text ?? "";
      } else {
        const out = await runCloudStt(primaryStt, int16Buffer);
        heard = out.text ?? "";
      }
      setTalkPhase("idle");
      if (heard) {
        setDraftAnswer(heard);
        setLastInputMode("talk");
      } else {
        setNotice("Didn't catch words in that clip—try holding Talk a moment longer.");
      }
      return;
    }

    // Multi-engine head-to-head benchmark on the exact same utterance:
    setBenchRows([
      { engine: "Moonshine Base", location: "On-Device (WebGPU/WASM)", transcript: "Running...", latencyMs: null, cost100kKidsPerMonth: "$0", status: "running" },
      { engine: "Whisper Base (.en)", location: "On-Device (WebGPU/WASM)", transcript: "Running...", latencyMs: null, cost100kKidsPerMonth: "$0", status: "running" },
      {
        engine: "Whisper Large V3 Turbo",
        location: "Cloud Fallback (Groq)",
        transcript: !speechStatus.cloudSpeechAllowed
          ? "Paused on public preview"
          : speechStatus.groqConfigured
            ? "Running..."
            : "Set GROQ_API_KEY in .env.local",
        latencyMs: null,
        cost100kKidsPerMonth: "$3,350",
        status: speechStatus.cloudSpeechAllowed && speechStatus.groqConfigured ? "running" : "skipped",
      },
      {
        engine: "Google Chirp 3 (v1)",
        location: "Cloud Baseline (Google)",
        transcript: !speechStatus.cloudSpeechAllowed
          ? "Paused on public preview"
          : speechStatus.googleConfigured
            ? "Running..."
            : "Set GOOGLE_APPLICATION_CREDENTIALS",
        latencyMs: null,
        cost100kKidsPerMonth: "$80,000",
        status: speechStatus.cloudSpeechAllowed && speechStatus.googleConfigured ? "running" : "skipped",
      },
    ]);

    // Run on-device sequentially so they don't fight over the iPad's GPU at the exact same millisecond, while cloud runs in parallel:
    const cloudWhisperPromise =
      speechStatus.cloudSpeechAllowed && speechStatus.groqConfigured ? runCloudStt("whisper-turbo", int16Buffer) : Promise.resolve(null);
    const cloudGooglePromise =
      speechStatus.cloudSpeechAllowed && speechStatus.googleConfigured ? runCloudStt("google-chirp3", int16Buffer) : Promise.resolve(null);

    const moonshine = await runOnDeviceWorker("moonshine-base", float32);
    const whisperLocal = await runOnDeviceWorker("whisper-base", float32);
    const [cloudWhisper, cloudGoogle] = await Promise.all([cloudWhisperPromise, cloudGooglePromise]);

    const updated: BenchRow[] = [
      {
        engine: `Moonshine Base (${moonshine.backend ?? "local"})`,
        location: "On-Device — 0 bytes sent",
        transcript: moonshine.ok ? moonshine.text || "(empty)" : `Error: ${moonshine.error}`,
        latencyMs: moonshine.elapsedMs ?? null,
        cost100kKidsPerMonth: "$0",
        status: moonshine.ok ? "ok" : "error",
      },
      {
        engine: `Whisper Base (${whisperLocal.backend ?? "local"})`,
        location: "On-Device — 0 bytes sent",
        transcript: whisperLocal.ok ? whisperLocal.text || "(empty)" : `Error: ${whisperLocal.error}`,
        latencyMs: whisperLocal.elapsedMs ?? null,
        cost100kKidsPerMonth: "$0",
        status: whisperLocal.ok ? "ok" : "error",
      },
      {
        engine: "Whisper Large V3 Turbo",
        location: "Cloud Fallback (ZDR)",
        transcript: !cloudWhisper ? "Skipped (no GROQ_API_KEY)" : cloudWhisper.ok ? cloudWhisper.text || "(empty)" : `Error: ${cloudWhisper.error}`,
        latencyMs: cloudWhisper?.elapsedMs ?? null,
        cost100kKidsPerMonth: "$3,350",
        status: !cloudWhisper ? "skipped" : cloudWhisper.ok ? "ok" : "error",
      },
      {
        engine: "Google Chirp 3 (v1)",
        location: "Cloud Baseline",
        transcript: !cloudGoogle ? "Skipped (no GOOGLE_APPLICATION_CREDENTIALS)" : cloudGoogle.ok ? cloudGoogle.text || "(empty)" : `Error: ${cloudGoogle.error}`,
        latencyMs: cloudGoogle?.elapsedMs ?? null,
        cost100kKidsPerMonth: "$80,000",
        status: !cloudGoogle ? "skipped" : cloudGoogle.ok ? "ok" : "error",
      },
    ];
    setBenchRows(updated);

    const chosenText =
      (primaryStt === "moonshine-base" && moonshine.text) ||
      (primaryStt === "whisper-base" && whisperLocal.text) ||
      (primaryStt === "whisper-turbo" && cloudWhisper?.text) ||
      (primaryStt === "google-chirp3" && cloudGoogle?.text) ||
      moonshine.text ||
      whisperLocal.text ||
      cloudWhisper?.text ||
      cloudGoogle?.text ||
      "";

    setTalkPhase("idle");
    if (chosenText) {
      setDraftAnswer(chosenText);
      setLastInputMode("talk");
    } else {
      setNotice("No words detected in clip.");
    }
  }

  function submitAnswer() {
    const trimmed = draftAnswer.trim();
    if (!trimmed || !inputConfig.enabled || judging) return;
    sendToCartridge({ type: "kernel:childInput", payload: { text: trimmed, inputMode: lastInputMode } });
    setDraftAnswer("");
  }

  const currentLineObj = lines.find((l) => l.id === selectedLineId) ?? lines[0];
  const ipaPreview = currentLineObj ? toSsmlWithHawaiianIpa(currentLineObj.text).replacements : [];

  return (
    <div className={styles.shell}>
      <audio ref={audioRef} preload="none" />

      {!activeCartridge ? (
        <section aria-label="Today's Wonder Wall">
          <header className={styles.topbar}>
            <span className={styles.brandTitle}>Wonder Wall</span>
            <Link href="/" className={styles.homeLink}>
              ← Quark Tutor
            </Link>
          </header>
          <div className={styles.wallGrid} aria-busy={wall === null} style={wall === null ? { visibility: "hidden" } : undefined}>
            {wallTiles.map((tile) => {
              const st = storesRef.current[tile.cartridgeId];
              const done = paired ? tile.done : (st?.events.some((e) => e.outcome === "right") ?? false);
              return (
                <button
                  key={tile.cartridgeId}
                  type="button"
                  className={`${styles.wallTile} ${done ? styles.wallTileExplored : ""}`}
                  disabled={sessionPaused}
                  onClick={() => setActiveId(tile.cartridgeId)}
                >
                  <div>
                    <div className={styles.tileWord}>{tile.word}</div>
                    <div className={styles.tileTagline}>{tile.tagline}</div>
                  </div>
                  {done && <div className={styles.tileBadge}>Done</div>}
                </button>
              );
            })}
          </div>
          {(sessionPaused || notice || wallNotice) && (
            <div className={styles.notice}>{sessionPaused ? SESSION_PAUSED_LINE : (notice ?? wallNotice)}</div>
          )}
        </section>
      ) : (
        <>
          <header className={styles.topbar}>
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => {
                stopReadAlong();
                setActiveId(null);
              }}
            >
              Back to wall
            </button>
          </header>

          {/* Strict Day-1 Isolation: sandbox="allow-scripts" (WITHOUT allow-same-origin) + CSP connect-src 'none' + single-origin img-src */}
          <div className={styles.frameWrap}>
            <iframe
              key={`${activeCartridge.id}-${mediaOrigin}`}
              ref={iframeRef}
              title={activeCartridge.word}
              sandbox="allow-scripts"
              srcDoc={injectMediaOriginCsp(activeCartridge.srcDoc, mediaOrigin)}
              onLoad={handleIframeLoad}
              className={styles.sandboxFrame}
              style={{ height: `${frameHeight}px` }}
            />
          </div>

          {/* Trusted Outer Kernel Voice & Answer Chrome */}
          <section className={styles.kernelBar} aria-label="Tutor voice and answer controls">
            <div className={styles.voiceRow}>
              <button
                type="button"
                className={`${styles.readBtn} ${readingState !== "idle" ? styles.readBtnActive : ""}`}
                onClick={() => toggleReadAlong()}
              >
                {readingState === "loading" ? "Getting it ready…" : readingState === "playing" ? "Stop" : "Read it to me"}
              </button>
            </div>

            {inputConfig.enabled && (
              <div className={styles.answerRow}>
                <button
                  type="button"
                  className={`${styles.talkBtn} ${talkPhase === "listening" ? styles.talkBtnListening : ""}`}
                  disabled={talkPhase === "transcribing"}
                  onPointerDown={(e) => void handleTalkPress(e)}
                  onPointerUp={() => void handleTalkRelease()}
                  onPointerCancel={() => void handleTalkRelease()}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {talkPhase === "listening"
                    ? "Listening…"
                    : talkPhase === "transcribing"
                      ? "Writing…"
                      : "Talk"}
                </button>

                <input
                  type="text"
                  className={styles.answerInput}
                  value={draftAnswer}
                  placeholder="Your answer"
                  onChange={(e) => {
                    setDraftAnswer(e.target.value);
                    setLastInputMode("type");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitAnswer();
                  }}
                />

                <button
                  type="button"
                  className={styles.submitBtn}
                  disabled={!draftAnswer.trim() || judging}
                  onClick={submitAnswer}
                >
                  {judging ? "One moment…" : inputConfig.submitLabel}
                </button>
              </div>
            )}

            {notice && <div className={styles.notice}>{notice}</div>}
          </section>
        </>
      )}

      {showLab && (
        <section className={styles.labPanel}>
          <div style={{ marginBottom: "12px", paddingBottom: "10px", borderBottom: "1px solid #e2dccd" }}>
            <strong>Parent Lineup Composer (family_cartridges): </strong>
            {WALL_CARTRIDGES.map((c) => (
              <label key={c.id} style={{ marginLeft: "12px", fontSize: "14px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={Boolean(enabledIds[c.id])}
                  onChange={(e) => setEnabledIds((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                />{" "}
                {c.word}
              </label>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "10px", alignItems: "center" }}>
            <strong>Slice 1 Engineering Lab — Voice Bake-Off & Fixed Database Inspector</strong>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" className={styles.tabBtn} onClick={() => warmupOnDeviceModel("moonshine-base")}>
                Preload Moonshine (~60 MB)
              </button>
              <button type="button" className={styles.tabBtn} onClick={() => warmupOnDeviceModel("whisper-base")}>
                Preload Whisper Base
              </button>
              <button
                type="button"
                className={styles.tabBtn}
                onClick={() =>
                  void toggleReadAlong(
                    "On Hawaiʻi Island, smooth pāhoehoe and rough ʻaʻā flow down from Kīlauea toward Kapoho.",
                    "demo",
                  )
                }
              >
                Test Hawaiian Sentence ({useHawaiianIpa ? "IPA ON" : "IPA OFF"})
              </button>
            </div>
          </div>

          <p style={{ fontSize: "13px", color: "#4e5851", margin: "8px 0" }}>
            On-Device Worker: <strong>{workerStatus}</strong> &bull; Sulafat TTS:{" "}
            <strong>
              {!speechStatus.cloudSpeechAllowed
                ? "Paused (public preview)"
                : speechStatus.googleConfigured
                  ? "Connected"
                  : "Not set (.env.local)"}
            </strong>{" "}
            &bull; Groq Whisper Fallback:{" "}
            <strong>
              {!speechStatus.cloudSpeechAllowed
                ? "Paused (public preview)"
                : speechStatus.groqConfigured
                  ? "Connected"
                  : "Not set (.env.local)"}
            </strong>{" "}
            &bull; Answer judge:{" "}
            <strong>
              {lastJudge
                ? `${lastJudge.source}${lastJudge.fallbackUsed ? " (fallback)" : ""}, ${lastJudge.verdict}, ${lastJudge.ms} ms`
                : "no answer judged yet"}
            </strong>{" "}
            &bull; Turns kept: <strong>{paired ? "paired device (Postgres)" : "this page only (preview)"}</strong>
          </p>

          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center", fontSize: "13px", marginTop: "8px" }}>
            <label>
              Primary STT populates box:{" "}
              <select value={primaryStt} onChange={(e) => setPrimaryStt(e.target.value as SttEngineChoice)}>
                <option value="moonshine-base">On-Device: Moonshine Base ($0/mo)</option>
                <option value="whisper-base">On-Device: Whisper Base ($0/mo)</option>
                <option value="whisper-turbo">Cloud: Whisper Large V3 Turbo</option>
                <option value="google-chirp3">Cloud: Google Chirp 3 (v1)</option>
              </select>
            </label>
            <label>
              <input type="checkbox" checked={compareAllStt} onChange={(e) => setCompareAllStt(e.target.checked)} /> Run all STT
              engines side-by-side on each clip
            </label>
            <label className={styles.ipaToggle}>
              <input type="checkbox" checked={useHawaiianIpa} onChange={(e) => setUseHawaiianIpa(e.target.checked)} /> ʻŌlelo Hawaiʻi IPA
              SSML (lab)
            </label>
          </div>

          {benchRows.length > 0 && (
            <table className={styles.benchTable}>
              <thead>
                <tr>
                  <th>Engine</th>
                  <th>Where Audio Goes</th>
                  <th>Heard Words (Zero Answer-Key Biasing)</th>
                  <th>Latency</th>
                  <th>100k Kids / Mo</th>
                </tr>
              </thead>
              <tbody>
                {benchRows.map((r) => (
                  <tr key={r.engine}>
                    <td>
                      <strong>{r.engine}</strong>
                    </td>
                    <td>{r.location}</td>
                    <td>{r.transcript}</td>
                    <td>{r.latencyMs !== null ? `${r.latencyMs} ms` : "—"}</td>
                    <td>{r.cost100kKidsPerMonth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className={styles.labGrid}>
            <div className={styles.labCard}>
              <strong>Fixed DB Point 4: cartridge_states (rev {storeSnapshot.revision})</strong>
              <pre className={styles.codePre}>{JSON.stringify(storeSnapshot.state, null, 2)}</pre>
            </div>
            <div className={styles.labCard}>
              <strong>Fixed DB Point 5: learning_events ({storeSnapshot.events.length} rows)</strong>
              <pre className={styles.codePre}>{JSON.stringify(storeSnapshot.events.slice(-4), null, 2)}</pre>
            </div>
            <div className={styles.labCard}>
              <strong>Active ʻŌlelo Hawaiʻi IPA Substitutions</strong>
              <pre className={styles.codePre}>
                {ipaPreview.length > 0
                  ? ipaPreview.map((r) => `${r.word} -> /${r.ipa}/`).join("\n")
                  : "No Hawaiian words on current screen."}
              </pre>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
