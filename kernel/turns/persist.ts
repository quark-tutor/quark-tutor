import "server-only";
import { createHash, createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { inquiryUnitProblem } from "../../cartridges/wall-cartridges";
import { withoutBlackballedBranch, type RefusalCode } from "../planner/governance";
import { planToday, WONDER_WALL_IDS } from "../planner/wall-loader";
import {
  assertPrivacySafeBoot,
  isPlainObject,
  isRushedTurn,
  MAX_CHILD_INPUT_CHARS,
  nextRushCount,
  PROTOCOL_VERSION,
  rushCountOf,
  sessionActionFor,
  turnCommitProblem,
  type KernelBootPayload,
  type LearningEventInput,
  type ReadingBand,
  type SessionAction,
  type SkillSlice,
  type TurnCommit,
} from "../bridge/protocol";
import { describeDbError, localDate, PersistError } from "./shared";

export { localDate, PersistError };

// The server side of the Kernel's persistence contract (docs/02-kernel-cartridge-contract.md),
// spoken to Postgres with the secret key. Nothing here is reachable without a paired device: a
// child's screen proves who it is with a device token, and every read and write below is scoped
// to that device's own child and family.
//
//   authenticateDevice()  a device token (Authorization: Bearer, or the quark_device cookie) to
//                         the device's child and family, or null.
//   bootSession()         refuses a Cartridge the family's lineup or a blackball rules out; then
//                         starts or resumes the day's session and builds the boot payload: today's
//                         assigned unit, the saved state, the child's skills, per-Cartridge seeds.
//   commitTurn()          saves one turn: the Cartridge's state behind a revision check, a row in
//                         learning_events, the skill ladder, the review queue, and the session's
//                         calm end when the child is rushing.
//   endSession()          closes a session that ended some other way.
//
// The privacy firewall: a Cartridge never sees family_id, child_id, a nickname or a birth month.
// It gets seeds derived per Cartridge (an HMAC of the child's and the family's secret seeds), so
// two Cartridges cannot recognise the same child, and a coarse reading band and age.
//
// Nothing here runs at import time, and no function creates a database client: each is given one.

export const DEVICE_COOKIE = "quark_device";

type Db = SupabaseClient;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ID_CHARS = 200;
const DAY_MS = 86_400_000;

export type Result<T> = { status: number; body: T };

// ---------------------------------------------------------------------------------------------
// Device authentication
// ---------------------------------------------------------------------------------------------

export type DeviceContext = {
  deviceId: string;
  familyId: string;
  childId: string;
  readingBand: ReadingBand;
  birthMonth: string; // YYYY-MM-DD, the first of the month. Never leaves the server.
  timezone: string;
  childSeed: Buffer;
  familySeed: Buffer;
};

function cookieValue(header: string | null, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) {
      const raw = part.slice(at + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return null;
}

// The device token a request carries, or null. A bearer token is sent on purpose. A cookie rides
// along with any request the browser makes, so one that another site caused is not accepted.
export function readDeviceToken(headers: Headers): string | null {
  const bearer = /^Bearer\s+(\S+)$/i.exec(headers.get("authorization")?.trim() ?? "")?.[1];
  const fromCookie = headers.get("sec-fetch-site") === "cross-site" ? null : cookieValue(headers.get("cookie"), DEVICE_COOKIE);
  const token = (bearer ?? fromCookie ?? "").trim();
  return token.length >= 16 && token.length <= 512 ? token : null;
}

// What `devices.token_hash` holds: the SHA-256 of the token, in hex. The token itself is never stored.
export function hashDeviceToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

// Postgres `bytea` arrives from the Data API as "\x" followed by hex.
function bytes(value: unknown): Buffer | null {
  if (typeof value !== "string" || !/^\\x([0-9a-f]{2})+$/i.test(value)) return null;
  return Buffer.from(value.slice(2), "hex");
}

const one = <T>(value: T | T[] | null | undefined): T | null => (Array.isArray(value) ? (value[0] ?? null) : (value ?? null));

// The paired device a request comes from, with its child and family; null when the request has no
// token, or the token matches no device that is still paired.
export async function authenticateDevice(headers: Headers, db: Db): Promise<DeviceContext | null> {
  const token = readDeviceToken(headers);
  if (!token) return null;
  const { data, error } = await db
    .from("devices")
    .select("id, family_id, child_id, children!inner(reading, birth_month, child_seed), families!inner(timezone, family_seed)")
    .eq("token_hash", hashDeviceToken(token))
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw new PersistError("Looking up the device failed", error);
  if (!data) return null;
  const child = one(data.children as unknown) as { reading?: string; birth_month?: string; child_seed?: unknown } | null;
  const family = one(data.families as unknown) as { timezone?: string; family_seed?: unknown } | null;
  const childSeed = bytes(child?.child_seed);
  const familySeed = bytes(family?.family_seed);
  if (!child || !family || !childSeed || !familySeed) return null;
  return {
    deviceId: data.id as string,
    familyId: data.family_id as string,
    childId: data.child_id as string,
    readingBand: (child.reading ?? "reads_alone") as ReadingBand,
    birthMonth: String(child.birth_month ?? ""),
    timezone: family.timezone || "UTC",
    childSeed,
    familySeed,
  };
}

// ---------------------------------------------------------------------------------------------
// Seeds, dates and ages
// ---------------------------------------------------------------------------------------------

// Deterministic for one child (or family) in one Cartridge, and different in every other Cartridge.
export function deriveCartridgeSeed(secretSeed: Buffer, cartridgeId: string): string {
  return createHmac("sha256", secretSeed).update(cartridgeId, "utf8").digest("hex");
}

// Whole years old, from a birth month. This coarse number is all a Cartridge is told.
export function ageInYears(birthMonth: string, today: string): number {
  const born = /^(\d{4})-(\d{2})/.exec(birthMonth);
  const now = /^(\d{4})-(\d{2})/.exec(today);
  if (!born || !now) return 0;
  const months = (Number(now[1]) - Number(born[1])) * 12 + (Number(now[2]) - Number(born[2]));
  return Math.max(0, Math.min(18, Math.floor(months / 12)));
}

// ---------------------------------------------------------------------------------------------
// The skill ladder and the review queue
// ---------------------------------------------------------------------------------------------

export type SkillPlace = SkillSlice["place"];
type TurnFacts = Pick<LearningEventInput, "mode" | "outcome" | "hintsUsed">;

// A check passes only unassisted: the right answer with no clue used.
export function passedCheck(turn: TurnFacts): boolean {
  return turn.mode === "check" && turn.outcome === "right" && turn.hintsUsed === 0;
}

// Where a skill stands after one turn. It only ever moves up:
//   not_yet -> practicing  on an explore or practice turn
//           -> checked     on a check passed unassisted
//           -> verified    on a check passed unassisted while a review of the skill was due
export function nextSkillPlace(current: SkillPlace, turn: TurnFacts, reviewDue: boolean): SkillPlace {
  if (turn.outcome === "info") return current;
  if (passedCheck(turn)) {
    if (reviewDue) return "verified";
    return current === "not_yet" || current === "practicing" ? "checked" : current;
  }
  if ((turn.mode === "explore" || turn.mode === "practice") && current === "not_yet") return "practicing";
  return current;
}

export type ReviewSchedule = { stability: number; reps: number; lapses: number; dueAt: Date; lastReview: Date };

// A plain interval ladder, in days, held in the queue's `stability` column: a first review is due
// the next day; each review passed when due multiplies the interval by 2.5; a review failed when
// due halves it and comes back the next day. (The queue's `difficulty` column is left untouched.)
export function nextReview(
  current: { stability: number; reps: number; lapses: number } | null,
  passed: boolean,
  now: Date,
): ReviewSchedule {
  if (!current) return { stability: 1, reps: 0, lapses: 0, dueAt: new Date(now.getTime() + DAY_MS), lastReview: now };
  if (passed) {
    const stability = Math.min(365, Math.max(1, current.stability) * 2.5);
    return { stability, reps: current.reps + 1, lapses: current.lapses, dueAt: new Date(now.getTime() + stability * DAY_MS), lastReview: now };
  }
  return {
    stability: Math.max(1, current.stability / 2),
    reps: current.reps,
    lapses: current.lapses + 1,
    dueAt: new Date(now.getTime() + DAY_MS),
    lastReview: now,
  };
}

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

// The device's open session if it began today (by the family's clock); otherwise a new one. Any
// other session the device left open is closed as "child_left".
async function startOrResumeSession(device: DeviceContext, db: Db, now: Date): Promise<string> {
  const open = await db
    .from("sessions")
    .select("id, started_at")
    .eq("device_id", device.deviceId)
    .is("ended_at", null)
    .order("started_at", { ascending: false });
  if (open.error) throw new PersistError("Reading the open session failed", open.error);

  const today = localDate(now, device.timezone);
  let resumed: string | null = null;
  const stale: string[] = [];
  for (const row of open.data ?? []) {
    if (!resumed && localDate(new Date(row.started_at as string), device.timezone) === today) resumed = row.id as string;
    else stale.push(row.id as string);
  }
  if (stale.length > 0) {
    const closed = await db
      .from("sessions")
      .update({ ended_at: now.toISOString(), ended_reason: "child_left" })
      .in("id", stale)
      .is("ended_at", null);
    if (closed.error) throw new PersistError("Closing an old session failed", closed.error);
  }
  if (resumed) return resumed;

  const started = await db
    .from("sessions")
    .insert({ family_id: device.familyId, child_id: device.childId, device_id: device.deviceId, started_at: now.toISOString() })
    .select("id")
    .single();
  if (started.error) throw new PersistError("Starting a session failed", started.error);
  return started.data.id as string;
}

export type EndSessionBody = { ok: boolean; ended?: boolean; error?: string };

// Close a session that ended without rushing: the wall is done for today, or the child left.
export async function endSession(device: DeviceContext, raw: unknown, db: Db, now: Date = new Date()): Promise<Result<EndSessionBody>> {
  if (!isPlainObject(raw) || typeof raw.sessionId !== "string" || !UUID.test(raw.sessionId)) {
    return { status: 400, body: { ok: false, error: "sessionId is required." } };
  }
  if (raw.reason !== "done_today" && raw.reason !== "child_left") {
    return { status: 400, body: { ok: false, error: "reason must be done_today or child_left." } };
  }
  const { data, error } = await db
    .from("sessions")
    .update({ ended_at: now.toISOString(), ended_reason: raw.reason })
    .eq("id", raw.sessionId)
    .eq("child_id", device.childId)
    .is("ended_at", null)
    .select("id");
  if (error) throw new PersistError("Ending the session failed", error);
  return { status: 200, body: { ok: true, ended: (data ?? []).length === 1 } };
}

// ---------------------------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------------------------

export type BootBody =
  | { paired: true; sessionId: string; boot: KernelBootPayload }
  | { paired: true; error: RefusalCode | "bad_request"; message: string };

// Why a Cartridge will not open, with the HTTP status that says so. The codes are for the Kernel
// shell; a child's screen shows none of them.
const REFUSALS: Record<RefusalCode, { status: number; message: string }> = {
  unknown_cartridge: { status: 404, message: "No such Cartridge is registered." },
  cartridge_not_approved: { status: 403, message: "This Cartridge is not approved." },
  cartridge_disabled: { status: 403, message: "This Cartridge is turned off for this child." },
  blackballed: { status: 403, message: "A guardian has ruled this out." },
  no_unit_today: { status: 404, message: "There is no unit for this Cartridge today." },
};
const refuseBoot = (code: RefusalCode): Result<BootBody> => ({
  status: REFUSALS[code].status,
  body: { paired: true, error: code, message: REFUSALS[code].message },
});

const DEFAULT_SKILL: SkillSlice = { place: "not_yet", pKnown: 0.1 };

export async function bootSession(device: DeviceContext, cartridgeId: unknown, db: Db, now: Date = new Date()): Promise<Result<BootBody>> {
  if (typeof cartridgeId !== "string" || !cartridgeId || cartridgeId.length > MAX_ID_CHARS) {
    return { status: 400, body: { paired: true, error: "bad_request", message: "cartridgeId is required." } };
  }
  // The same plan the wall is drawn from, so nothing opens here that is not allowed there.
  const plan = await planToday(device, db, now, WONDER_WALL_IDS.includes(cartridgeId) ? WONDER_WALL_IDS : [cartridgeId]);
  const tile = plan.tiles.find((planned) => planned.cartridgeId === cartridgeId);
  if (!tile) return refuseBoot(plan.refusals.get(cartridgeId) ?? "unknown_cartridge");

  const [cartridge, unit] = await Promise.all([
    db.from("cartridges").select("id, skill_keys").eq("id", cartridgeId).maybeSingle(),
    tile.unitId
      ? db.from("curriculum_units").select("payload").eq("id", tile.unitId).eq("approved", true).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (cartridge.error) throw new PersistError("Reading the Cartridge failed", cartridge.error);
  if (unit.error) throw new PersistError("Reading the unit failed", unit.error);
  const skillKeys = (cartridge.data?.skill_keys as string[] | null) ?? [];

  let assignment: Record<string, unknown> = {};
  if (tile.unitId) {
    const payload = unit.data?.payload;
    const problem = inquiryUnitProblem(payload);
    if (problem) {
      console.error(`bootSession: unit ${tile.unitId} cannot be shown: ${problem}`);
      return refuseBoot("no_unit_today");
    }
    assignment = withoutBlackballedBranch(payload as Record<string, unknown>, plan.blackballs);
  }
  // Written last, so nothing in a unit's payload can stand in for them.
  assignment = { ...assignment, assignmentId: tile.assignmentId, lowerDoorstep: tile.lowerDoorstep };

  const sessionId = await startOrResumeSession(device, db, now);

  const [saved, skillRows, settingRows, sessionDays] = await Promise.all([
    db.from("cartridge_states").select("state, revision").eq("child_id", device.childId).eq("cartridge_id", cartridgeId).maybeSingle(),
    skillKeys.length > 0
      ? db.from("skill_states").select("skill_key, place, p_known").eq("child_id", device.childId).in("skill_key", skillKeys)
      : Promise.resolve({ data: [], error: null }),
    db.from("family_cartridges").select("child_id, settings").eq("family_id", device.familyId).eq("cartridge_id", cartridgeId),
    db.from("sessions").select("started_at").eq("family_id", device.familyId).order("started_at", { ascending: false }).limit(1000),
  ]);
  if (saved.error) throw new PersistError("Reading the saved state failed", saved.error);
  if (skillRows.error) throw new PersistError("Reading the skills failed", skillRows.error);
  if (settingRows.error) throw new PersistError("Reading the settings failed", settingRows.error);
  if (sessionDays.error) throw new PersistError("Reading the family's sessions failed", sessionDays.error);

  const skills: Record<string, SkillSlice> = {};
  for (const key of skillKeys) skills[key] = { ...DEFAULT_SKILL };
  for (const row of skillRows.data ?? []) {
    skills[row.skill_key as string] = { place: row.place as SkillPlace, pKnown: Number(row.p_known) };
  }

  // A setting for this child wins over the household's.
  const settings =
    (settingRows.data ?? []).find((row) => row.child_id === device.childId)?.settings ??
    (settingRows.data ?? []).find((row) => row.child_id === null)?.settings ??
    {};

  const today = localDate(now, device.timezone);
  const daysPlayed = new Set((sessionDays.data ?? []).map((row) => localDate(new Date(row.started_at as string), device.timezone)));

  const boot: KernelBootPayload = {
    protocolVersion: PROTOCOL_VERSION,
    cartridgeId,
    today,
    childSeed: deriveCartridgeSeed(device.childSeed, cartridgeId),
    familySeed: deriveCartridgeSeed(device.familySeed, cartridgeId),
    sharedDaysPlayed: Math.max(1, daysPlayed.size),
    readingBand: device.readingBand,
    ageBand: ageInYears(device.birthMonth, today),
    settings: isPlainObject(settings) ? settings : {},
    skills,
    state: isPlainObject(saved.data?.state) ? saved.data.state : {},
    revision: Number(saved.data?.revision ?? 0),
    assignment,
  };
  assertPrivacySafeBoot(boot);
  return { status: 200, body: { paired: true, sessionId, boot } };
}

// ---------------------------------------------------------------------------------------------
// The turn commit
// ---------------------------------------------------------------------------------------------

export type CommitCode = "bad_request" | "unknown_cartridge" | "session_not_open" | "revision_mismatch";

export type CommitBody = {
  ok: boolean;
  revision: number;
  sessionAction: SessionAction;
  code?: CommitCode;
  error?: string;
};

const refuse = (status: number, code: CommitCode, error: string, revision = 0): Result<CommitBody> => ({
  status,
  body: { ok: false, revision, sessionAction: "continue", code, error },
});

// The skill ladder and the review queue for one saved turn. The turn's row in learning_events is
// the record; these two tables are read from it, so a failure here is reported, not fatal.
async function recordMastery(
  device: DeviceContext,
  cartridgeId: string,
  event: LearningEventInput,
  db: Db,
  now: Date,
): Promise<void> {
  if (event.outcome === "info" || event.skillKeys.length === 0) return;

  // skill_states and review_queue both point at `skills`, so a key the catalog does not hold is skipped.
  const known = await db.from("skills").select("key").in("key", event.skillKeys);
  if (known.error) throw new PersistError("Reading the skill catalog failed", known.error);
  const keys = (known.data ?? []).map((row) => row.key as string);
  if (keys.length === 0) return;

  const [states, reviews] = await Promise.all([
    db.from("skill_states").select("skill_key, place, attempts").eq("child_id", device.childId).in("skill_key", keys),
    event.mode === "check"
      ? db
          .from("review_queue")
          .select("id, skill_key, due_at, stability, reps, lapses")
          .eq("child_id", device.childId)
          .eq("cartridge_id", cartridgeId)
          .in("skill_key", keys)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (states.error) throw new PersistError("Reading the skill ladder failed", states.error);
  if (reviews.error) throw new PersistError("Reading the review queue failed", reviews.error);

  const passed = passedCheck(event);
  for (const key of keys) {
    const state = (states.data ?? []).find((row) => row.skill_key === key);
    const review = (reviews.data ?? []).find((row) => row.skill_key === key);
    const reviewDue = Boolean(review && new Date(review.due_at as string).getTime() <= now.getTime());

    const saved = await db.from("skill_states").upsert(
      {
        child_id: device.childId,
        family_id: device.familyId,
        skill_key: key,
        place: nextSkillPlace((state?.place as SkillPlace | undefined) ?? "not_yet", event, reviewDue),
        attempts: Number(state?.attempts ?? 0) + 1,
        updated_at: now.toISOString(),
      },
      { onConflict: "child_id,skill_key" },
    );
    if (saved.error) throw new PersistError("Saving the skill ladder failed", saved.error);

    if (event.mode !== "check") continue;
    if (!review && passed) {
      // The first unassisted pass: ask again tomorrow.
      const next = nextReview(null, true, now);
      const queued = await db.from("review_queue").insert({
        child_id: device.childId,
        family_id: device.familyId,
        cartridge_id: cartridgeId,
        skill_key: key,
        due_at: next.dueAt.toISOString(),
        stability: next.stability,
        reps: next.reps,
        lapses: next.lapses,
        check_payload: {},
        last_review: next.lastReview.toISOString(),
      });
      if (queued.error) throw new PersistError("Scheduling the review failed", queued.error);
    } else if (review && reviewDue) {
      // A due review, passed or not.
      const next = nextReview(
        { stability: Number(review.stability), reps: Number(review.reps), lapses: Number(review.lapses) },
        passed,
        now,
      );
      const advanced = await db
        .from("review_queue")
        .update({
          due_at: next.dueAt.toISOString(),
          stability: next.stability,
          reps: next.reps,
          lapses: next.lapses,
          last_review: next.lastReview.toISOString(),
        })
        .eq("id", review.id as string);
      if (advanced.error) throw new PersistError("Advancing the review failed", advanced.error);
    }
  }
}

// Save one turn.
//
// The Data API has no transaction that spans tables, and this migration-free job adds no database
// function, so the commit is ordered to fail safe instead:
//   1. Everything is checked before anything is written.
//   2. The Cartridge's state is saved with a compare-and-swap on `revision`: of two commits that
//      expect the same revision, exactly one wins and the other gets 409.
//   3. The turn's row is added to learning_events. If that fails, step 2 is put back.
//   4. The skill ladder, the review queue, the assignment's status and the session's end follow.
//      Each is read from the saved turn, so a failure there is logged and does not fail the turn.
export async function commitTurn(device: DeviceContext, raw: unknown, db: Db, now: Date = new Date()): Promise<Result<CommitBody>> {
  // --- 1. check ---
  if (!isPlainObject(raw)) return refuse(400, "bad_request", "The request body must be a JSON object.");
  const { sessionId, cartridgeId, expectedRevision, assignmentId } = raw;
  if (typeof sessionId !== "string" || !UUID.test(sessionId)) return refuse(400, "bad_request", "sessionId is required.");
  if (typeof cartridgeId !== "string" || !cartridgeId || cartridgeId.length > MAX_ID_CHARS) {
    return refuse(400, "bad_request", "cartridgeId is required.");
  }
  if (typeof expectedRevision !== "number" || !Number.isInteger(expectedRevision) || expectedRevision < 0) {
    return refuse(400, "bad_request", "expectedRevision must be a whole number, 0 or more.");
  }
  const commit = { requestId: String(raw.requestId ?? ""), expectedRevision, nextState: raw.nextState, event: raw.event } as TurnCommit;
  const problem = turnCommitProblem(commit);
  if (problem) return refuse(400, "bad_request", problem);
  const event = commit.event;

  const [session, cartridge, current, assignment] = await Promise.all([
    db.from("sessions").select("id, started_at, ended_at").eq("id", sessionId).eq("child_id", device.childId).maybeSingle(),
    db.from("cartridges").select("id").eq("id", cartridgeId).maybeSingle(),
    db.from("cartridge_states").select("state, revision").eq("child_id", device.childId).eq("cartridge_id", cartridgeId).maybeSingle(),
    // The assignment the Kernel shell was booted with, if it is this child's and this Cartridge's.
    typeof assignmentId === "string" && UUID.test(assignmentId)
      ? db.from("assignments").select("id, status").eq("id", assignmentId).eq("child_id", device.childId).eq("cartridge_id", cartridgeId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (session.error) throw new PersistError("Reading the session failed", session.error);
  if (cartridge.error) throw new PersistError("Reading the Cartridge failed", cartridge.error);
  if (current.error) throw new PersistError("Reading the saved state failed", current.error);
  if (assignment.error) throw new PersistError("Reading the assignment failed", assignment.error);

  const savedRevision = Number(current.data?.revision ?? 0);
  if (!cartridge.data) return refuse(404, "unknown_cartridge", `No Cartridge "${cartridgeId}" is registered.`, savedRevision);
  if (!session.data || session.data.ended_at) {
    return refuse(409, "session_not_open", "This session has ended. Start a new one.", savedRevision);
  }
  const mismatch = (revision: number) =>
    refuse(409, "revision_mismatch", `Revision mismatch: expected ${revision}, got ${expectedRevision}.`, revision);
  if (savedRevision !== expectedRevision) return mismatch(savedRevision);

  const earlier = await db
    .from("learning_events")
    .select("rushed")
    .eq("child_id", device.childId)
    .eq("session_id", sessionId)
    .gte("created_at", session.data.started_at as string)
    .order("created_at", { ascending: true })
    .limit(500);
  if (earlier.error) throw new PersistError("Reading the session's turns failed", earlier.error);
  const rushed = isRushedTurn(event);
  const sessionAction = sessionActionFor(nextRushCount(rushCountOf((earlier.data ?? []).map((row) => Boolean(row.rushed))), rushed));

  // --- 2. the state, behind the revision check ---
  const revision = expectedRevision + 1;
  const nextRow = { state: commit.nextState, revision, updated_at: now.toISOString() };
  const stateOf = () => db.from("cartridge_states").select("revision").eq("child_id", device.childId).eq("cartridge_id", cartridgeId).maybeSingle();
  if (current.data) {
    const swapped = await db
      .from("cartridge_states")
      .update(nextRow)
      .eq("child_id", device.childId)
      .eq("cartridge_id", cartridgeId)
      .eq("revision", expectedRevision)
      .select("revision");
    if (swapped.error) throw new PersistError("Saving the state failed", swapped.error);
    if ((swapped.data ?? []).length !== 1) return mismatch(Number((await stateOf()).data?.revision ?? savedRevision));
  } else {
    const created = await db
      .from("cartridge_states")
      .insert({ child_id: device.childId, family_id: device.familyId, cartridge_id: cartridgeId, ...nextRow });
    // 23505: another commit created the row first.
    if (created.error?.code === "23505") return mismatch(Number((await stateOf()).data?.revision ?? 1));
    if (created.error) throw new PersistError("Saving the state failed", created.error);
  }

  // --- 3. the turn ---
  const logged = await db.from("learning_events").insert({
    family_id: device.familyId,
    child_id: device.childId,
    session_id: sessionId,
    cartridge_id: cartridgeId,
    assignment_id: assignment.data?.id ?? null,
    skill_keys: event.skillKeys,
    mode: event.mode,
    outcome: event.outcome,
    hints_used: event.hintsUsed,
    duration_ms: Math.min(2_147_483_647, Math.round(event.durationMs)),
    rushed,
    input_mode: event.inputMode,
    child_input: event.childInput === undefined ? null : event.childInput.slice(0, MAX_CHILD_INPUT_CHARS),
    parent_summary: event.parentSummary,
    telemetry: event.telemetry ?? {},
    created_at: now.toISOString(),
  });
  if (logged.error) {
    // Put the state back, so the Cartridge can send the same turn again.
    const undone = current.data
      ? await db
          .from("cartridge_states")
          .update({ state: current.data.state, revision: expectedRevision, updated_at: now.toISOString() })
          .eq("child_id", device.childId)
          .eq("cartridge_id", cartridgeId)
          .eq("revision", revision)
      : await db.from("cartridge_states").delete().eq("child_id", device.childId).eq("cartridge_id", cartridgeId).eq("revision", revision);
    throw new PersistError(
      `Saving the turn failed${undone.error ? `, and the state could not be put back (${describeDbError(undone.error)})` : "; the state was put back"}`,
      logged.error,
    );
  }

  // --- 4. what follows from the turn ---
  try {
    await recordMastery(device, cartridgeId, event, db, now);
  } catch (error) {
    console.error("commitTurn: the turn is saved, but the skill ladder was not updated:", error instanceof Error ? error.message : error);
  }
  // A question answered, or every clue used and the question handed to a person, finishes the day's
  // assignment: the unit is not scheduled again. Going deeper stays open for as long as the child likes.
  if (assignment.data?.status === "live" && (event.outcome === "right" || event.outcome === "handoff")) {
    const done = await db.from("assignments").update({ status: "done" }).eq("id", assignment.data.id as string).eq("status", "live");
    if (done.error) console.error("commitTurn: the turn is saved, but the assignment was not marked done:", describeDbError(done.error));
  }
  if (sessionAction === "end_session") {
    const ended = await db
      .from("sessions")
      .update({ ended_at: now.toISOString(), ended_reason: "rushing" })
      .eq("id", sessionId)
      .is("ended_at", null);
    if (ended.error) console.error("commitTurn: the turn is saved, but the session was not closed:", describeDbError(ended.error));
  }

  return { status: 200, body: { ok: true, revision, sessionAction } };
}
