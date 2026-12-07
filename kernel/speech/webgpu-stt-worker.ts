// On-Device Speech-to-Text Web Worker (Primary Tier: $0.00/mo, <300ms on modern iPads, voice never leaves the home).
// Runs Moonshine Base or Whisper Base inside a background thread using WebGPU with automatic WASM fallback.
// Rule 3 invariant: Zero answer-key biasing—pure transcription of 16 kHz Float32 audio.

import { env, pipeline } from "@huggingface/transformers";

env.allowLocalModels = false;

export type OnDeviceModelKey = "moonshine-base" | "whisper-base";

const MODEL_IDS: Record<OnDeviceModelKey, string> = {
  "moonshine-base": "onnx-community/moonshine-base-ONNX",
  "whisper-base": "onnx-community/whisper-base.en",
};

type AsrCallable = (audio: Float32Array, opts?: Record<string, unknown>) => Promise<{ text?: string } | { text?: string }[]>;

const loaded = new Map<string, Promise<AsrCallable>>();

async function hasWebGpu(): Promise<boolean> {
  try {
    const nav = self.navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
    if (!nav.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function getTranscriber(modelKey: OnDeviceModelKey): Promise<{ run: AsrCallable; backend: "webgpu" | "wasm" }> {
  const webgpu = await hasWebGpu();
  const backend: "webgpu" | "wasm" = webgpu ? "webgpu" : "wasm";
  const cacheKey = `${modelKey}:${backend}`;

  if (!loaded.has(cacheKey)) {
    const modelId = MODEL_IDS[modelKey];
    const p = (pipeline as unknown as (task: string, model: string, opts: Record<string, unknown>) => Promise<AsrCallable>)(
      "automatic-speech-recognition",
      modelId,
      {
        device: backend,
        dtype: backend === "webgpu" ? { encoder_model: "fp32", decoder_model_merged: "q4" } : "q8",
        progress_callback: (prog: { status?: string; progress?: number; file?: string }) => {
          if (prog.status === "progress" && typeof prog.progress === "number") {
            self.postMessage({
              type: "worker:progress",
              modelKey,
              backend,
              percent: Math.round(prog.progress),
              file: prog.file ?? "",
            });
          }
        },
      },
    );
    loaded.set(cacheKey, p);
  }

  try {
    const run = await loaded.get(cacheKey)!;
    return { run, backend };
  } catch (err) {
    loaded.delete(cacheKey);
    // If WebGPU shader compilation fails on an older browser version, gracefully fall back to WASM.
    if (backend === "webgpu") {
      const fallbackKey = `${modelKey}:wasm`;
      if (!loaded.has(fallbackKey)) {
        const p = (pipeline as unknown as (task: string, model: string, opts: Record<string, unknown>) => Promise<AsrCallable>)(
          "automatic-speech-recognition",
          MODEL_IDS[modelKey],
          { device: "wasm", dtype: "q8" },
        );
        loaded.set(fallbackKey, p);
      }
      const run = await loaded.get(fallbackKey)!;
      return { run, backend: "wasm" };
    }
    throw err;
  }
}

self.addEventListener("message", async (event: MessageEvent) => {
  const msg = event.data as
    | { type: "warmup"; requestId: string; modelKey: OnDeviceModelKey }
    | { type: "transcribe"; requestId: string; modelKey: OnDeviceModelKey; samples: Float32Array };

  if (!msg || typeof msg.type !== "string") return;

  try {
    if (msg.type === "warmup") {
      const t0 = performance.now();
      const { backend } = await getTranscriber(msg.modelKey);
      self.postMessage({
        type: "worker:warmed",
        requestId: msg.requestId,
        modelKey: msg.modelKey,
        backend,
        elapsedMs: Math.round(performance.now() - t0),
      });
      return;
    }

    if (msg.type === "transcribe") {
      const { run, backend } = await getTranscriber(msg.modelKey);
      const t0 = performance.now();
      const out = await run(msg.samples);
      const elapsedMs = Math.round(performance.now() - t0);
      const text = (Array.isArray(out) ? out[0]?.text : out?.text)?.trim() ?? "";
      self.postMessage({
        type: "worker:transcript",
        requestId: msg.requestId,
        modelKey: msg.modelKey,
        backend,
        text,
        elapsedMs,
      });
    }
  } catch (err) {
    self.postMessage({
      type: "worker:error",
      requestId: msg.requestId,
      modelKey: msg.modelKey,
      error: err instanceof Error ? err.message : "On-device STT failed",
    });
  }
});
