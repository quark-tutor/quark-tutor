import { NextResponse, type NextRequest } from "next/server";
import { commitTurn, type CommitBody } from "@/kernel/turns/persist";
import { askerOf, NO_STORE, readJsonBody } from "@/kernel/turns/request";

// POST /api/kernel/turn — save one turn for a paired device's child.
//
//   200 { ok: true, revision, sessionAction }   saved
//   400 bad_request        the turn is not one the contract allows (state over 64 KB, a parent
//                          summary over 240 characters, free text in telemetry, ...)
//   401                    no paired device: nothing is ever saved for an unpaired screen
//   404 unknown_cartridge  the Cartridge is not registered
//   409 revision_mismatch  the state moved on since this turn was built
//   409 session_not_open   the session has ended
//   503                    the database could not be reached

const json = (body: CommitBody | { ok: false; error: string }, status: number) =>
  NextResponse.json(body, { status, headers: NO_STORE });

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  try {
    const who = await askerOf(request);
    if (!who.db || !who.device) return json({ ok: false, error: "This screen is not paired." }, 401);
    if (body === undefined) return json({ ok: false, error: "Send the turn as a JSON body." }, 400);
    const committed = await commitTurn(who.device, body, who.db);
    return json(committed.body, committed.status);
  } catch (error) {
    console.error("turn: the turn was not saved:", error instanceof Error ? error.message : error);
    return json({ ok: false, error: "The turn could not be saved right now." }, 503);
  }
}
