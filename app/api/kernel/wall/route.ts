import { NextResponse, type NextRequest } from "next/server";
import { loadDailyWall } from "@/kernel/planner/wall-loader";
import { askerOf, NO_STORE } from "@/kernel/turns/request";

// GET /api/kernel/wall — today's Wonder Wall for a paired screen.
//
//   { paired: false }                      no paired device: the public preview. No database call.
//   { paired: true, today, tiles }         the tiles this child may open today, in order, each with
//                                          its word, tagline, position, lowerDoorstep and status.
//   503 { paired: true, error }            the database could not be reached
//
// Nothing in the reply names the child or the family.

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

export async function GET(request: NextRequest) {
  try {
    const who = await askerOf(request);
    if (!who.db || !who.device) return json({ paired: false });
    return json(await loadDailyWall(who.device, who.db));
  } catch (error) {
    console.error("wall: today's wall could not be composed:", error instanceof Error ? error.message : error);
    return json({ paired: true, error: "unavailable" }, 503);
  }
}
