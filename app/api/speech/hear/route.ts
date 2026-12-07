import { NextRequest, NextResponse } from "next/server";
import { checkLiveCloudSpeechGuard } from "@/kernel/speech/cost-guard";
import { hasGoogleCredentials, transcribeGoogleChirp3 } from "@/kernel/speech/google-cloud";
import { hasGroqCredentials, transcribeWhisperTurbo } from "@/kernel/speech/whisper-cloud";

const MAX_PCM_BYTES = 16_000 * 2 * 30; // 30 seconds of 16 kHz 16-bit mono PCM
const MIN_PCM_BYTES = 16_000 * 2 * 0.3; // 0.3 seconds minimum

export async function POST(req: NextRequest) {
  const guard = checkLiveCloudSpeechGuard();
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.reason, code: guard.code }, { status: 503 });
  }

  const provider = req.nextUrl.searchParams.get("provider") ?? "whisper-turbo";
  const buf = await req.arrayBuffer();

  if (buf.byteLength < MIN_PCM_BYTES) {
    return NextResponse.json({ error: "Clip under 0.3 seconds." }, { status: 400 });
  }
  if (buf.byteLength > MAX_PCM_BYTES) {
    return NextResponse.json({ error: "Clip exceeds 30-second limit." }, { status: 413 });
  }

  const pcm = new Uint8Array(buf);
  const t0 = performance.now();

  try {
    if (provider === "whisper-turbo") {
      if (!hasGroqCredentials()) {
        return NextResponse.json({ error: "GROQ_API_KEY not configured." }, { status: 503 });
      }
      const text = await transcribeWhisperTurbo(pcm);
      return NextResponse.json({ provider, text, serverMs: Math.round(performance.now() - t0) });
    }

    if (provider === "google-chirp3") {
      if (!hasGoogleCredentials()) {
        return NextResponse.json({ error: "GOOGLE_APPLICATION_CREDENTIALS not configured." }, { status: 503 });
      }
      const text = await transcribeGoogleChirp3(pcm);
      return NextResponse.json({ provider, text, serverMs: Math.round(performance.now() - t0) });
    }

    return NextResponse.json({ error: "Unknown STT provider." }, { status: 400 });
  } catch (err) {
    // Rule 7: Log error kind only, never the audio clip or transcribed words.
    const msg = err instanceof Error ? err.message.split("\n")[0] : "STT failed";
    console.error(`hear (${provider}): ${msg}`);
    return NextResponse.json({ error: "Transcription failed." }, { status: 502 });
  }
}
