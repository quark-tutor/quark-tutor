import "server-only";

// Cloud Fallback STT Tier: Whisper Large V3 Turbo ($0.00067/min — 24x cheaper than Google Chirp 3).
// Rule 3 invariant: NEVER pass accepted answers in `prompt`, so STT never biases a wrong guess toward the right answer.

export function hasGroqCredentials(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function pcm16kToWav(pcm: Uint8Array): Uint8Array {
  const sampleRate = 16_000;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeAscii = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + pcm.byteLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, pcm.byteLength, true);

  const out = new Uint8Array(44 + pcm.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}

export async function transcribeWhisperTurbo(pcm16kMono: Uint8Array): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new Error("GROQ_API_KEY not configured in .env.local.");

  const wav = pcm16kToWav(pcm16kMono);
  const form = new FormData();
  form.append("file", new Blob([wav.buffer as ArrayBuffer], { type: "audio/wav" }), "clip.wav");
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", "en");
  form.append("temperature", "0");
  form.append("response_format", "json");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Whisper Turbo HTTP ${res.status}`);
  }
  const data = (await res.json()) as { text?: string };
  return (data.text ?? "").trim();
}
