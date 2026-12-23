import { NextResponse, type NextRequest } from "next/server";
import { handleJudgeRequest } from "@/kernel/judge/service";
import { askerOf, NO_STORE, readJsonBody, type Asker } from "@/kernel/turns/request";

// POST /api/kernel/judge — judge one answer a child gave to a card's question.
//
// The reply is exactly { verdict, fallbackUsed, source }. The judge's reasoning stays on the
// server. A request with no paired device is judged by the word rule in production, at $0
// (kernel/judge/cost-guard.ts), so the public preview works and can never spend.
export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (body === undefined) {
    return NextResponse.json({ error: "Send the question and the answer as a JSON body." }, { status: 400, headers: NO_STORE });
  }

  // A device that cannot be looked up right now is treated as no device: the child still gets a
  // verdict, from the live judge where a visitor may use it and from the word rule otherwise.
  let asker: Asker = { db: null, device: null };
  try {
    asker = await askerOf(request);
  } catch (error) {
    console.error("judge: the device could not be looked up:", error instanceof Error ? error.message : error);
  }

  const handled = await handleJudgeRequest(body, {
    caller: asker.device ? { familyId: asker.device.familyId, deviceId: asker.device.deviceId } : null,
    db: asker.db,
    signal: request.signal,
  });
  return NextResponse.json(handled.body, { status: handled.status, headers: NO_STORE });
}
