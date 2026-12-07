import { NextRequest, NextResponse } from "next/server";
import { isSpeakableText } from "@/kernel/speech/allowlist";
import { checkLiveCloudSpeechGuard } from "@/kernel/speech/cost-guard";
import { hasGoogleCredentials, readCachedPhraseMp3, synthesizePhraseMp3 } from "@/kernel/speech/google-cloud";

export async function GET(req: NextRequest) {
  const phrase = (req.nextUrl.searchParams.get("text") ?? req.nextUrl.searchParams.get("phrase") ?? "").trim();
  const useHawaiianIpa = req.nextUrl.searchParams.get("ipa") !== "0";

  if (!phrase || !isSpeakableText(phrase)) {
    return NextResponse.json({ error: "Text is not on the approved Cartridge allowlist." }, { status: 404 });
  }

  // Always serve already-cached MP3s at $0 cost, even when live cloud synthesis is paused in production.
  const cached = readCachedPhraseMp3(phrase, { useHawaiianIpa });
  if (cached) {
    return new NextResponse(cached.mp3.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
        "X-Speech-Cache": "HIT",
        "X-Hawaiian-Ipa-Count": String(cached.replacements.length),
      },
    });
  }

  const guard = checkLiveCloudSpeechGuard();
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.reason, code: guard.code }, { status: 503 });
  }

  if (!hasGoogleCredentials()) {
    return NextResponse.json(
      { error: "GOOGLE_APPLICATION_CREDENTIALS not set in .env.local." },
      { status: 503 },
    );
  }

  try {
    const { mp3, cacheHit, replacements } = await synthesizePhraseMp3(phrase, { useHawaiianIpa });
    return new NextResponse(mp3.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
        "X-Speech-Cache": cacheHit ? "HIT" : "MISS",
        "X-Hawaiian-Ipa-Count": String(replacements.length),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message.split("\n")[0].replace(/"[^"]*"/g, '""') : "TTS failed";
    console.error(`say: synthesis failed (${message})`);
    return NextResponse.json({ error: "Read aloud failed." }, { status: 502 });
  }
}
