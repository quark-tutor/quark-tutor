import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { boatTagline, WALL_CARTRIDGES } from "../../cartridges/wall-cartridges";
import { isPlainObject, type ReadingBand } from "../bridge/protocol";
import type { DeviceContext } from "../turns/persist";
import { localDate, PersistError, readAllRows } from "../turns/shared";
import {
  cartridgeRefusal,
  lineupRowFor,
  subjectsBlackballed,
  type BlackballRow,
  type CartridgeRow,
  type LineupRow,
  type RefusalCode,
} from "./governance";
import {
  composeDailyWall,
  pickDeduplicatedUnits,
  weekStartOf,
  type CandidateUnit,
  type ChildTileHistory,
  type LensId,
} from "./wall-composer";

// Today's Wonder Wall for one paired child, from Postgres.
//
//   planToday()      reads what the family allows, what the child has done and what the Commons
//                    holds; keeps today's assignments and adds one for each tile that has none.
//   loadDailyWall()  the same, as the plain list a child's screen draws: GET /api/kernel/wall.
//
// bootSession() (kernel/turns/persist.ts) asks planToday() too, so what may be opened and what is
// on the wall are settled in one place.
//
// The wall adds an assignment by itself only for a neutral Commons unit: approved, with no
// contested value point (`values_points = '{}'`) and nothing a guardian has blackballed. A unit
// that touches a value point reaches a child only through an assignment that has already passed
// the family's policy gate.

type Db = SupabaseClient;

// The Wonder Wall's six tiles, in their base order.
export const WONDER_WALL_IDS: readonly string[] = WALL_CARTRIDGES.map((cartridge) => cartridge.id);

const BANDS: readonly ReadingBand[] = ["read_to", "reads_alone", "chapter_books", "fluent"];

type UnitRow = {
  id: string;
  cartridge_id: string;
  subject_tags: string[] | null;
  domains: string[] | null;
  lens: string | null;
  reading_band: ReadingBand;
  values_points: number[] | null;
  subject_key: string | null;
  tagline: string | null;
};

type AssignmentRow = {
  id: string;
  cartridge_id: string;
  unit_id: string | null;
  scheduled_day: string;
  status: string;
  policy: string;
  policy_notes: unknown;
  created_at: string;
};

export type PlannedTile = {
  cartridgeId: string;
  word: string;
  tagline: string;
  position: number;
  lowerDoorstep: boolean;
  preferredLens: LensId;
  status: "live" | "done";
  assignmentId: string;
  unitId: string | null; // curriculum_units.id; null for a Cartridge that teaches with no unit (Boat)
};

export type DayPlan = {
  today: string;
  tiles: PlannedTile[];
  refusals: Map<string, RefusalCode>;
  blackballs: BlackballRow[];
};

// The nth assignment of a Cartridge for a child on a day always gets the same id, so two screens
// that compose the same wall at the same moment add it once: the second insert finds it there.
export function assignmentIdFor(childId: string, day: string, cartridgeId: string, nth: number): string {
  const hex = createHash("sha256").update(JSON.stringify([childId, day, cartridgeId, nth])).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const byAge = (a: AssignmentRow, b: AssignmentRow) =>
  a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1;

const ASSIGNMENT_COLUMNS = "id, cartridge_id, unit_id, scheduled_day, status, policy, policy_notes, created_at";

export async function planToday(
  device: DeviceContext,
  db: Db,
  now: Date = new Date(),
  cartridgeIds: readonly string[] = WONDER_WALL_IDS,
): Promise<DayPlan> {
  const today = localDate(now, device.timezone);
  const ids = [...cartridgeIds];

  const [cartridgeRows, lineupRows, blackballRows, units, assignments, sessions, taps, ...lastTurns] = await Promise.all([
    db.from("cartridges").select("id, title, status, kind, domains, skill_keys").in("id", ids),
    db.from("family_cartridges").select("child_id, cartridge_id, enabled, slots_per_day, settings").eq("family_id", device.familyId),
    db.from("blackballs").select("cartridge_id, topic, point_number").eq("family_id", device.familyId).is("lifted_at", null),
    readAllRows<UnitRow>("Reading the Commons units failed", (from, to) =>
      db
        .from("curriculum_units")
        .select("id, cartridge_id, subject_tags, domains, lens, reading_band, values_points, subject_key:payload->>subjectKey, tagline:payload->>tagline")
        .in("cartridge_id", ids)
        .eq("approved", true)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    readAllRows<AssignmentRow>("Reading the child's assignments failed", (from, to) =>
      db.from("assignments").select(ASSIGNMENT_COLUMNS).eq("child_id", device.childId).order("id", { ascending: true }).range(from, to),
    ),
    db.from("sessions").select("started_at").eq("child_id", device.childId).order("started_at", { ascending: false }).limit(1000),
    // A tap on "Go deeper" is its own turn, with outcome "info".
    db
      .from("learning_events")
      .select("assignment_id, telemetry")
      .eq("child_id", device.childId)
      .eq("outcome", "info")
      .order("created_at", { ascending: false })
      .limit(1000),
    ...ids.map((id) =>
      db
        .from("learning_events")
        .select("cartridge_id, created_at")
        .eq("child_id", device.childId)
        .eq("cartridge_id", id)
        .order("created_at", { ascending: false })
        .limit(1),
    ),
  ]);
  if (cartridgeRows.error) throw new PersistError("Reading the Cartridges failed", cartridgeRows.error);
  if (lineupRows.error) throw new PersistError("Reading the family's lineup failed", lineupRows.error);
  if (blackballRows.error) throw new PersistError("Reading the family's blackballs failed", blackballRows.error);
  if (sessions.error) throw new PersistError("Reading the child's sessions failed", sessions.error);
  if (taps.error) throw new PersistError("Reading the child's deeper choices failed", taps.error);

  // --- what the family allows ---
  const cartridges = new Map(((cartridgeRows.data ?? []) as CartridgeRow[]).map((row) => [row.id, row]));
  const lineup = (lineupRows.data ?? []) as LineupRow[];
  const blackballs = (blackballRows.data ?? []) as BlackballRow[];
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const stopped = (unit: UnitRow) =>
    subjectsBlackballed(blackballs, {
      subjectTags: unit.subject_tags,
      domains: unit.domains,
      subjectKey: unit.subject_key,
      valuesPoints: unit.values_points,
    });
  const refusals = new Map<string, RefusalCode>();
  for (const id of ids) {
    const refusal = cartridgeRefusal(cartridges.get(id), {
      lineup,
      blackballs,
      childId: device.childId,
      onByDefault: WONDER_WALL_IDS.includes(id),
    });
    if (refusal) refusals.set(id, refusal);
  }

  // --- what the child has done ---
  const dayOf = (at: unknown) => localDate(new Date(String(at)), device.timezone);
  const activeDays = [...new Set((sessions.data ?? []).map((row) => dayOf(row.started_at)))].filter((day) => day < today);
  const history = new Map<string, ChildTileHistory>();
  ids.forEach((cartridgeId, i) => {
    const { data, error } = lastTurns[i];
    if (error) throw new PersistError("Reading the child's last turns failed", error);
    const last = data?.[0] ? dayOf(data[0].created_at) : "";
    history.set(cartridgeId, {
      cartridgeId,
      daysSinceLastOpened: activeDays.filter((day) => day > last).length,
      deepChoicesByLens: {},
    });
  });
  const assignmentById = new Map(assignments.map((row) => [row.id, row]));
  const deepChoicesByLens: Partial<Record<LensId, number>> = {};
  for (const tap of taps.data ?? []) {
    if (!isPlainObject(tap.telemetry) || tap.telemetry.chose_deeper !== true) continue;
    const assignment = assignmentById.get(String(tap.assignment_id));
    const lens = unitById.get(assignment?.unit_id ?? "")?.lens as LensId | null | undefined;
    if (assignment && lens) {
      deepChoicesByLens[lens] = (deepChoicesByLens[lens] ?? 0) + 1;
      const tile = history.get(assignment.cartridge_id);
      if (tile) tile.deepChoicesByLens[lens] = (tile.deepChoicesByLens[lens] ?? 0) + 1;
    }
  }

  const composed = composeDailyWall(
    ids.map((id) => ({ cartridgeId: id, label: cartridges.get(id)?.title ?? id, enabled: !refusals.has(id) })),
    today,
    history,
    deepChoicesByLens,
  );

  // --- today's assignments: the ones already there, then one for each tile that has none ---
  const needsUnit = (cartridgeId: string) => cartridges.get(cartridgeId)?.kind === "exploration";
  const passed = assignments.filter((row) => row.policy === "passed" && (row.status === "live" || row.status === "done")).sort(byAge);
  const usable = (row: AssignmentRow) => {
    if (!row.unit_id) return !needsUnit(row.cartridge_id);
    const unit = unitById.get(row.unit_id); // approved units only
    return Boolean(unit && !stopped(unit));
  };
  const todays = new Map<string, AssignmentRow>();
  for (const row of passed) {
    if (row.scheduled_day === today && usable(row) && !todays.has(row.cartridge_id)) todays.set(row.cartridge_id, row);
  }

  const weekStart = weekStartOf(today);
  const weekEnd = localDate(new Date(Date.parse(`${weekStart}T12:00:00Z`) + 6 * 86_400_000), "UTC");
  const asSubjects = (unit: UnitRow) => ({ unitId: unit.id, subjectKey: unit.subject_key ?? "", subjectTags: unit.subject_tags ?? [] });
  const thisWeek = assignments
    .filter((row) => row.status !== "struck" && row.policy !== "blocked" && row.scheduled_day >= weekStart && row.scheduled_day <= weekEnd)
    .map((row) => unitById.get(row.unit_id ?? ""))
    .filter((unit): unit is UnitRow => Boolean(unit && !stopped(unit)))
    .map(asSubjects);

  const finished = new Set(assignments.filter((row) => row.status === "done").map((row) => row.unit_id));
  const scheduledBefore = new Set(passed.filter((row) => row.scheduled_day < today).map((row) => row.unit_id));
  const neutral = units.filter((unit) => (unit.values_points ?? []).length === 0);
  const pool: CandidateUnit[] = neutral
    .filter((unit) => !stopped(unit))
    .map((unit) => ({
      ...asSubjects(unit),
      cartridgeId: unit.cartridge_id,
      compatibleLenses: unit.lens ? [unit.lens as LensId] : [],
      seenByChild: finished.has(unit.id),
      scheduledBefore: scheduledBefore.has(unit.id),
      bandDistance: Math.abs(BANDS.indexOf(unit.reading_band) - BANDS.indexOf(device.readingBand)),
    }));

  const open = composed.filter((tile) => !todays.has(tile.cartridgeId));
  const picks = pickDeduplicatedUnits(
    open.filter((tile) => needsUnit(tile.cartridgeId)),
    pool,
    thisWeek,
  );
  const added = open
    .filter((tile) => picks.has(tile.cartridgeId) || !needsUnit(tile.cartridgeId))
    .map((tile) => ({
      id: assignmentIdFor(
        device.childId,
        today,
        tile.cartridgeId,
        assignments.filter((row) => row.scheduled_day === today && row.cartridge_id === tile.cartridgeId).length,
      ),
      family_id: device.familyId,
      child_id: device.childId,
      week_start: weekStart,
      scheduled_day: today,
      cartridge_id: tile.cartridgeId,
      unit_id: picks.get(tile.cartridgeId)?.unitId ?? null,
      status: "live",
      policy: "passed",
      policy_notes: { added_by: "wall", reason: "neutral_commons", lower_doorstep: tile.lowerDoorstep, lens: tile.preferredLens },
    }));
  if (added.length > 0) {
    const saved = await db.from("assignments").upsert(added, { onConflict: "id", ignoreDuplicates: true });
    if (saved.error) throw new PersistError("Adding today's assignments failed", saved.error);
    // Read them back: another screen may have added the same ones a moment earlier.
    const back = await db.from("assignments").select(ASSIGNMENT_COLUMNS).in("id", added.map((row) => row.id));
    if (back.error) throw new PersistError("Reading today's assignments back failed", back.error);
    for (const row of (back.data ?? []) as AssignmentRow[]) if (usable(row)) todays.set(row.cartridge_id, row);
  }

  // --- the wall ---
  const tiles: PlannedTile[] = [];
  for (const tile of composed) {
    const row = todays.get(tile.cartridgeId);
    if (!row) {
      const stoppedHere = units.some((unit) => unit.cartridge_id === tile.cartridgeId && !finished.has(unit.id) && stopped(unit));
      refusals.set(tile.cartridgeId, stoppedHere ? "blackballed" : "no_unit_today");
      continue;
    }
    // Settled when the assignment is made, so a card does not change under a child who has begun it.
    const notes = isPlainObject(row.policy_notes) ? row.policy_notes : {};
    tiles.push({
      cartridgeId: tile.cartridgeId,
      word: tile.label,
      tagline:
        unitById.get(row.unit_id ?? "")?.tagline ??
        (tile.cartridgeId === "boat" ? boatTagline(lineupRowFor(lineup, "boat", device.childId)?.settings) : ""),
      position: tiles.length,
      lowerDoorstep: typeof notes.lower_doorstep === "boolean" ? notes.lower_doorstep : tile.lowerDoorstep,
      preferredLens: tile.preferredLens,
      status: row.status === "done" ? "done" : "live",
      assignmentId: row.id,
      unitId: row.unit_id,
    });
  }
  return { today, tiles, refusals, blackballs };
}

// One tile as a child's screen is told of it: no id of a child, a family, a unit or an assignment.
export type WallTile = Pick<PlannedTile, "cartridgeId" | "word" | "tagline" | "position" | "lowerDoorstep" | "status">;
export type WallBody = { paired: true; today: string; tiles: WallTile[] };

export async function loadDailyWall(device: DeviceContext, db: Db, now: Date = new Date()): Promise<WallBody> {
  const plan = await planToday(device, db, now);
  return {
    paired: true,
    today: plan.today,
    tiles: plan.tiles.map(({ cartridgeId, word, tagline, position, lowerDoorstep, status }) => ({
      cartridgeId,
      word,
      tagline,
      position,
      lowerDoorstep,
      status,
    })),
  };
}
