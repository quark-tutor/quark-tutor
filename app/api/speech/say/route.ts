import { NextRequest, NextResponse } from "next/server";
import { isSpeakableText } from "@/kernel/speech/allowlist";
import { checkLiveCloudSpeechGuard } from "@/kernel/speech/cost-guard";
import { hasGoogleCredentials, readCachedPhraseMp3, synthesizePhraseMp3 } from "@/kernel/speech/google-cloud";

function buildMp3Response(
  req: NextRequest,
  mp3: Uint8Array,
  cacheState: "HIT" | "MISS",
  ipaCount: number,
): NextResponse {
  const total = mp3.byteLength;
  const baseHeaders: Record<string, string> = {
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Speech-Cache": cacheState,
    "X-Hawaiian-Ipa-Count": String(ipaCount),
  };

  const rangeHeader = req.headers.get("range");
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match || (match[1] === "" && match[2] === "")) {
      return new NextResponse(null, {
        status: 416,
        headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
      });
    }

    let start: number;
    let end: number;
    if (match[1] === "") {
      const suffixLength = Number(match[2]);
      if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
        return new NextResponse(null, {
          status: 416,
          headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
        });
      }
      start = Math.max(0, total - suffixLength);
      end = total - 1;
    } else {
      start = Number(match[1]);
      end = match[2] === "" ? total - 1 : Math.min(total - 1, Number(match[2]));
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
      return new NextResponse(null, {
        status: 416,
        headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
      });
    }

    const chunk = mp3.subarray(start, end + 1);
    const body = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer;
    return new NextResponse(body, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": String(chunk.byteLength),
      },
    });
  }

  const body = mp3.buffer.slice(mp3.byteOffset, mp3.byteOffset + mp3.byteLength) as ArrayBuffer;
  return new NextResponse(body, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(total),
    },
  });
}

export async function GET(req: NextRequest) {
  const phrase = (req.nextUrl.searchParams.get("text") ?? req.nextUrl.searchParams.get("phrase") ?? "").trim();
  const useHawaiianIpa = req.nextUrl.searchParams.get("ipa") !== "0";

  if (!phrase || !isSpeakableText(phrase)) {
    return NextResponse.json({ error: "Text is not on the approved Cartridge allowlist." }, { status: 404 });
  }

  // Always serve already-cached MP3s at $0 cost, even when live cloud synthesis is paused in production.
  const cached = readCachedPhraseMp3(phrase, { useHawaiianIpa });
  if (cached) {
    return buildMp3Response(req, cached.mp3, "HIT", cached.replacements.length);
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
    return buildMp3Response(req, mp3, cacheHit ? "HIT" : "MISS", replacements.length);
  } catch (err) {
    const message = err instanceof Error ? err.message.split("\n")[0].replace(/"[^"]*"/g, '""') : "TTS failed";
    console.error(`say: synthesis failed (${message})`);
    return NextResponse.json({ error: "Read aloud failed." }, { status: 502 });
  }
}
