import { NextResponse, type NextRequest } from "next/server";
import { isPlainObject } from "@/kernel/bridge/protocol";
import { bootSession, endSession } from "@/kernel/turns/persist";
import { askerOf, NO_STORE, readJsonBody, type Asker } from "@/kernel/turns/request";

// /api/kernel/session — a paired screen's session and each Cartridge's boot payload.
//
//   GET                         { paired } only: is this screen paired? Nothing is written.
//   GET ?cartridgeId=<id>       starts or resumes today's session and returns the Cartridge's
//   POST { cartridgeId }        privacy-safe boot payload with its sessionId.
//   POST { action: "end", sessionId, reason }   closes a session ("done_today" or "child_left").
//
// A screen with no paired device gets { paired: false } with HTTP 200, and the Kernel shell then
// keeps turns in its own memory: that is the public preview, which never touches a database.

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

const UNAVAILABLE = { paired: true, error: "unavailable", message: "The saved session could not be reached." } as const;

async function asker(request: NextRequest): Promise<Asker | null> {
  try {
    return await askerOf(request);
  } catch (error) {
    console.error("session: the device could not be looked up:", error instanceof Error ? error.message : error);
    return null;
  }
}

export async function GET(request: NextRequest) {
  const who = await asker(request);
  if (!who) return json(UNAVAILABLE, 503);
  if (!who.db || !who.device) return json({ paired: false });
  const cartridgeId = request.nextUrl.searchParams.get("cartridgeId");
  if (!cartridgeId) return json({ paired: true });
  try {
    const booted = await bootSession(who.device, cartridgeId, who.db);
    return json(booted.body, booted.status);
  } catch (error) {
    console.error("session: boot failed:", error instanceof Error ? error.message : error);
    return json(UNAVAILABLE, 503);
  }
}

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  const who = await asker(request);
  if (!who) return json(UNAVAILABLE, 503);
  if (!who.db || !who.device) return json({ paired: false });
  if (!isPlainObject(body)) {
    return json({ paired: true, error: "bad_request", message: "Send a JSON body with a cartridgeId." }, 400);
  }
  try {
    if (body.action === "end") {
      const ended = await endSession(who.device, body, who.db);
      return json({ paired: true, ...ended.body }, ended.status);
    }
    const booted = await bootSession(who.device, body.cartridgeId, who.db);
    return json(booted.body, booted.status);
  } catch (error) {
    console.error("session: the request failed:", error instanceof Error ? error.message : error);
    return json(UNAVAILABLE, 503);
  }
}
