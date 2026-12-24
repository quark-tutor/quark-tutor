import { NextRequest, NextResponse } from "next/server";
import { isSpeakableText } from "@/kernel/speech/allowlist";
import { findClip, makeClip, type ClipSource } from "@/kernel/speech/clip-cache";
import { commonsSentences } from "@/kernel/speech/commons-allowlist";
import { checkLiveCloudSpeechGuard } from "@/kernel/speech/cost-guard";
import { hasGoogleCredentials } from "@/kernel/speech/google-cloud";
import { askerOf, type Asker } from "@/kernel/turns/request";

function buildMp3Response(
  req: NextRequest,
  mp3: Uint8Array,
  cacheState: "HIT" | "MISS",
  ipaCount: number,
  source?: ClipSource,
): NextResponse {
  const total = mp3.byteLength;
  const baseHeaders: Record<string, string> = {
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Speech-Cache": cacheState,
    "X-Hawaiian-Ipa-Count": String(ipaCount),
    ...(source ? { "X-Speech-Cache-Source": source } : {}),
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

// GET /api/speech/say?text=<sentences>&ipa=<1|0> — one read-aloud clip as audio/mpeg, whole (200) or
// a byte range (206), which iPad Safari needs.
//
//   404  the text is not on the showcase allowlist nor part of an approved Commons unit
//   503  the clip is in no cache tier, and this request may not have one synthesized (paid cloud
//        speech is paused in production, except for a paired device), or the allowlist is unreachable
//   502  Google could not make the clip
//
// `X-Speech-Cache` says HIT or MISS; `X-Speech-Cache-Source` says which tier a HIT came from.
export async function GET(req: NextRequest) {
  const phrase = (req.nextUrl.searchParams.get("text") ?? req.nextUrl.searchParams.get("phrase") ?? "").trim();
  const useHawaiianIpa = req.nextUrl.searchParams.get("ipa") !== "0";

  // The showcase list first: it is built in, so the public preview never asks a database.
  if (!phrase || !isSpeakableText(phrase)) {
    let commons: ReadonlySet<string>;
    try {
      commons = phrase ? await commonsSentences() : new Set();
    } catch (error) {
      console.error("say: the approved units could not be read:", error instanceof Error ? error.message : error);
      return NextResponse.json({ error: "Read aloud is not available right now." }, { status: 503 });
    }
    if (!isSpeakableText(phrase, commons)) {
      return NextResponse.json({ error: "Text is not on the approved Cartridge allowlist." }, { status: 404 });
    }
  }

  // Always serve already-cached MP3s at $0 cost, even when live cloud synthesis is paused in production.
  const found = await findClip(phrase, { useHawaiianIpa });
  if (found) return buildMp3Response(req, found.mp3, "HIT", found.ipaCount, found.source);

  // A new clip costs money. A paired device may have one made even where the public may not.
  const guard = checkLiveCloudSpeechGuard();
  let asker: Asker = { db: null, device: null };
  try {
    asker = await askerOf(req);
  } catch (error) {
    console.error("say: the device could not be looked up:", error instanceof Error ? error.message : error);
  }
  if (!guard.allowed && !asker.device) {
    return NextResponse.json({ error: guard.reason, code: guard.code }, { status: 503 });
  }

  if (!hasGoogleCredentials()) {
    return NextResponse.json(
      { error: "GOOGLE_APPLICATION_CREDENTIALS not set in .env.local." },
      { status: 503 },
    );
  }

  try {
    const made = await makeClip(phrase, {
      useHawaiianIpa,
      db: asker.db,
      familyId: asker.device?.familyId,
      deviceId: asker.device?.deviceId,
    });
    return buildMp3Response(req, made.mp3, "MISS", made.ipaCount);
  } catch (err) {
    const message = err instanceof Error ? err.message.split("\n")[0].replace(/"[^"]*"/g, '""') : "TTS failed";
    console.error(`say: synthesis failed (${message})`);
    return NextResponse.json({ error: "Read aloud failed." }, { status: 502 });
  }
}
