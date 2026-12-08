"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { injectMediaOriginCsp, WALL_CARTRIDGES } from "@/cartridges/wall-cartridges";
import { composeDailyWall } from "@/kernel/planner/wall-composer";
import {
  applyTurnCommit,
  assertPrivacySafeBoot,
  isCartridgeMessage,
  judgeByWordRule,
  PROTOCOL_VERSION,
  type InputConfig,
  type KernelBootPayload,
  type KernelStoreState,
  type KernelToCartridgeMessage,
  type ReadableLine,
} from "@/kernel/bridge/protocol";
import { splitIntoPhrases, toSsmlWithHawaiianIpa } from "@/kernel/speech/pronunciation";
import type { OnDeviceModelKey } from "@/kernel/speech/webgpu-stt-worker";
import styles from "./kernel.module.css";

const SAMPLE_RATE = 16_000;
const MAX_HOLD_MS = 30_000;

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

  // Read-Along state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const readAbortRef = useRef<boolean>(false);
  const [readingState, setReadingState] = useState<"idle" | "loading" | "playing">("idle");
  const [useHawaiianIpa, setUseHawaiianIpa] = useState<boolean>(true);
  const [activePhraseText, setActivePhraseText] = useState<string | null>(null);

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
  const todayIso = "2026-12-05";
  const dailyWall = composeDailyWall(
    WALL_CARTRIDGES.map((c) => ({ cartridgeId: c.id, label: c.word, enabled: Boolean(enabledIds[c.id]) })),
    todayIso,
    new Map(),
    {},
  );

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

      if (msg.type === "cartridge:judge") {
        const verdict = judgeByWordRule(msg.payload.acceptedAnswers, msg.payload.childAnswer);
        sendToCartridge({
          type: "kernel:judgeResult",
          payload: { requestId: msg.payload.requestId, verdict, fallbackUsed: true },
        });
      }

      if (msg.type === "cartridge:commitTurn" && activeId) {
        const store = (storesRef.current[activeId] ??= { revision: 0, state: {}, recentRushes: 0, events: [] });
        const result = applyTurnCommit(store, msg.payload);
        setStoreSnapshot({
          revision: store.revision,
          state: { ...store.state },
          recentRushes: store.recentRushes,
          events: [...store.events],
        });
        if (result.sessionAction === "slow_down") {
          setNotice("Kernel Conduct Rule: Let's slow down and think it through before guessing.");
        } else if (result.sessionAction === "end_session") {
          setNotice("Kernel Conduct Rule: Let's stop here for now. Here is something to think about until next time.");
        }
        sendToCartridge({
          type: "kernel:commitAck",
          payload: {
            requestId: msg.payload.requestId,
            ok: result.ok,
            revision: result.revision,
            sessionAction: result.sessionAction,
            error: result.error,
          },
        });
      }

      if (msg.type === "cartridge:completeTile") {
        stopReadAlong();
        if (msg.payload.handoffLine) {
          setNotice(`Handoff for Home: ${msg.payload.handoffLine}`);
        }
        if (msg.payload.reason === "done_today") {
          setActiveId(null);
        }
      }

      if (msg.type === "cartridge:securityReport") {
        const r = msg.payload;
        setSecurityReport(
          `Verified inside iframe: Cookies blocked=${r.cookieBlocked}, Parent DOM blocked=${r.parentDomBlocked}, Network fetch blocked=${r.networkFetchBlocked}`,
        );
      }
    }

    window.addEventListener("message", onMessage);
    if (activeId) handleIframeLoad();
    return () => window.removeEventListener("message", onMessage);
  }, [activeId]);

  function handleIframeLoad() {
    if (!activeId) return;
    stopReadAlong();
    setNotice(null);
    setSecurityReport(null);
    const store = (storesRef.current[activeId] ??= { revision: 0, state: {}, recentRushes: 0, events: [] });
    setStoreSnapshot({
      revision: store.revision,
      state: { ...store.state },
      recentRushes: store.recentRushes,
      events: [...store.events],
    });

    const boot: KernelBootPayload = {
      protocolVersion: PROTOCOL_VERSION,
      cartridgeId: activeId,
      today: new Date().toISOString().slice(0, 10),
      childSeed: `hmac-child-${activeId}-demo`,
      familySeed: `hmac-family-${activeId}-demo`,
      sharedDaysPlayed: 1,
      readingBand: "chapter_books",
      ageBand: 9,
      mediaOrigin: mediaOrigin || (typeof window !== "undefined" ? window.location.origin : undefined),
      settings: {},
      skills: {
        "math.times-3-4": { place: "working", pKnown: 0.45 },
        "science.engineering.optics": { place: "working", pKnown: 0.3 },
      },
      state: store.state,
      revision: store.revision,
      assignment: null,
    };
    assertPrivacySafeBoot(boot);
    sendToCartridge({ type: "kernel:boot", payload: boot });
  }

  // Synchronized Read-Along: single continuous MP3 started synchronously inside the tap gesture
  // (matching Quark v1's iPad Safari audio unlock), with real-time phrase highlighting via ontimeupdate.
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
    setActivePhraseText(null);
    sendToCartridge({ type: "kernel:readProgress", payload: { lineId: selectedLineId, phraseIndex: -1, playing: false } });
  }

  function toggleReadAlong(customText?: string, customLineId?: string) {
    if (readingState !== "idle") {
      stopReadAlong();
      return;
    }

    const lineId = customLineId ?? selectedLineId;
    const lineObj = lines.find((l) => l.id === lineId) ?? lines[0];
    const fullText = (customText ?? lineObj?.text ?? "").trim();
    const phrases =
      !customText && lineObj?.phrases && lineObj.phrases.length > 0
        ? lineObj.phrases
        : splitIntoPhrases(fullText);
    const audio = audioRef.current;
    if (phrases.length === 0 || !audio) return;

    readAbortRef.current = false;
    setNotice(null);

    // Compute cumulative character weights (+ brief breath pause per sentence) so highlighting tracks Sulafat smoothly.
    const PAUSE_WEIGHT = 10;
    const totalWeight = phrases.reduce((sum, p) => sum + p.length + PAUSE_WEIGHT, 0) || 1;
    const cumulativeEnds: number[] = [];
    let acc = 0;
    for (const p of phrases) {
      acc += p.length + PAUSE_WEIGHT;
      cumulativeEnds.push(acc / totalWeight);
    }

    const url = `/api/speech/say?text=${encodeURIComponent(fullText)}&ipa=${useHawaiianIpa ? "1" : "0"}`;
    if (audio.getAttribute("src") !== url) {
      audio.src = url;
    } else {
      audio.currentTime = 0;
    }

    setReadingState("loading");
    setActivePhraseText(phrases[0]);
    sendToCartridge({ type: "kernel:readProgress", payload: { lineId, phraseIndex: 0, playing: true } });

    const syncPhraseHighlight = () => {
      if (readAbortRef.current) return;
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : audio.seekable.length > 0 && Number.isFinite(audio.seekable.end(0)) && audio.seekable.end(0) > 0
            ? audio.seekable.end(0)
            : 0;
      if (!dur) return;
      const ratio = Math.min(1, Math.max(0, audio.currentTime / dur));
      const foundIdx = cumulativeEnds.findIndex((end) => ratio <= end);
      const idx = foundIdx === -1 ? phrases.length - 1 : foundIdx;
      setActivePhraseText(phrases[idx]);
      sendToCartridge({ type: "kernel:readProgress", payload: { lineId, phraseIndex: idx, playing: true } });
    };

    audio.onplaying = () => {
      if (!readAbortRef.current) {
        setReadingState("playing");
        syncPhraseHighlight();
      }
    };
    audio.onloadedmetadata = syncPhraseHighlight;
    audio.ondurationchange = syncPhraseHighlight;
    audio.ontimeupdate = syncPhraseHighlight;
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
    if (!trimmed || !inputConfig.enabled) return;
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
          <div className={styles.wallGrid}>
            {dailyWall.map((tile) => {
              const spec = WALL_CARTRIDGES.find((c) => c.id === tile.cartridgeId)!;
              const st = storesRef.current[spec.id];
              const rightTurns = st?.events.filter((e) => e.outcome === "right").length ?? 0;
              return (
                <button
                  key={spec.id}
                  type="button"
                  className={`${styles.wallTile} ${rightTurns > 0 ? styles.wallTileExplored : ""}`}
                  onClick={() => setActiveId(spec.id)}
                >
                  <div>
                    <div className={styles.tileWord}>{spec.word}</div>
                    <div className={styles.tileTagline}>{spec.tagline}</div>
                  </div>
                  {rightTurns > 0 && <div className={styles.tileBadge}>Done</div>}
                </button>
              );
            })}
          </div>
          {notice && <div className={styles.notice}>{notice}</div>}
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
                  disabled={!draftAnswer.trim()}
                  onClick={submitAnswer}
                >
                  {inputConfig.submitLabel}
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
            </strong>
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
