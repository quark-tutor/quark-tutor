import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const askerMock = vi.hoisted(() => ({ askerOf: vi.fn() }));
vi.mock("@/kernel/turns/request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/kernel/turns/request")>()),
  askerOf: askerMock.askerOf,
}));

import { GET as wallGet } from "@/app/api/kernel/wall/route";
import { CATALOG_CARTRIDGES, catalogUnitRowId, catalogUnitRows } from "@/cartridges/wall-catalog";
import { FakeDb, type Row } from "../testing/fake-db";
import type { DeviceContext } from "../turns/persist";
import { assignmentIdFor, loadDailyWall, planToday } from "./wall-loader";

const DEVICE: DeviceContext = {
  deviceId: "11111111-1111-4111-8111-111111111111",
  familyId: "22222222-2222-4222-8222-222222222222",
  childId: "33333333-3333-4333-8333-333333333333",
  readingBand: "chapter_books",
  birthMonth: "2017-03-01",
  timezone: "Pacific/Honolulu",
  childSeed: Buffer.alloc(32, 7),
  familySeed: Buffer.alloc(32, 9),
};
const at = (day: string) => new Date(`${day}T20:00:00.000Z`); // 10:00 in Honolulu
const MONDAY = "2026-12-21";
const id = catalogUnitRowId;
const ball = (over: Row) => ({ family_id: DEVICE.familyId, cartridge_id: null, topic: null, point_number: null, lifted_at: null, ...over });
const asDb = (db: FakeDb) => db as never;

function commons(): FakeDb {
  const db = new FakeDb();
  db.tables.cartridges = CATALOG_CARTRIDGES.map((row) => ({ ...row }));
  db.tables.curriculum_units = catalogUnitRows().map((row) => ({ ...row }));
  return db;
}

const plan = async (db: FakeDb, day = MONDAY, device = DEVICE) => planToday(device, asDb(db), at(day));
const unitOf = (tiles: Array<{ cartridgeId: string; unitId: string | null }>, cartridgeId: string) => tiles.find((t) => t.cartridgeId === cartridgeId)?.unitId;
const tagsOf = (db: FakeDb, unitId: unknown) => (db.tables.curriculum_units.find((u) => u.id === unitId)?.subject_tags ?? []) as string[];
const finish = (db: FakeDb, unitId: string, cartridgeId: string, day: string) =>
  (db.tables.assignments ??= []).push({
    id: assignmentIdFor(DEVICE.childId, day, cartridgeId, 0),
    child_id: DEVICE.childId,
    cartridge_id: cartridgeId,
    unit_id: unitId,
    scheduled_day: day,
    status: "done",
    policy: "passed",
    policy_notes: null,
    created_at: `${day}T20:00:00Z`,
  });

describe("today's wall from the Commons", () => {
  it("puts all six tiles up for a family that has set nothing, each with a passed assignment, and changes nothing when asked again", async () => {
    const db = commons();
    const wall = await loadDailyWall(DEVICE, asDb(db), at(MONDAY));
    expect(wall).toMatchObject({ paired: true, today: MONDAY });
    expect(wall.tiles.map((t) => t.cartridgeId).sort()).toEqual(["boat", "listen", "look", "story", "wonder", "world"]);
    expect(wall.tiles.map((t) => t.position)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(wall.tiles.every((t) => t.status === "live" && t.tagline.length > 0)).toBe(true);
    expect(wall.tiles.find((t) => t.cartridgeId === "boat")?.tagline).toBe("Harbor Market (3s & 4s)");

    expect(db.tables.assignments).toHaveLength(6);
    for (const row of db.tables.assignments) {
      expect(row).toMatchObject({ family_id: DEVICE.familyId, child_id: DEVICE.childId, week_start: MONDAY, scheduled_day: MONDAY, status: "live", policy: "passed" });
    }
    expect(await loadDailyWall(DEVICE, asDb(db), at(MONDAY))).toEqual(wall);
    expect(db.tables.assignments).toHaveLength(6);
  });

  it("tells the screen nothing that names the child, the family, a unit or an assignment", async () => {
    const db = commons();
    const wall = await loadDailyWall(DEVICE, asDb(db), at(MONDAY));
    expect(Object.keys(wall.tiles[0]).sort()).toEqual(["cartridgeId", "lowerDoorstep", "position", "status", "tagline", "word"]);
    const sent = JSON.stringify(wall);
    for (const secret of [DEVICE.childId, DEVICE.familyId, DEVICE.deviceId, "2017-03", ...db.tables.assignments.map((a) => String(a.id))]) {
      expect(sent).not.toContain(secret);
    }
  });

  it("rotates the tiles from one day to the next", async () => {
    const db = commons();
    const first = (await plan(db, "2026-12-21")).tiles.map((t) => t.cartridgeId);
    const second = (await plan(db, "2026-12-22")).tiles.map((t) => t.cartridgeId);
    expect(second).toEqual([...first.slice(1), first[0]]);
  });

  it("makes the same assignments when two screens ask at the same moment", async () => {
    const db = commons();
    const [a, b] = await Promise.all([plan(db), plan(db)]);
    expect(a.tiles).toEqual(b.tiles);
    expect(db.tables.assignments).toHaveLength(6);
  });

  it("never puts two units that share a subject tag in one week, over many children and a month of days", async () => {
    let together = 0;
    for (let child = 0; child < 12; child += 1) {
      const db = commons();
      const device = { ...DEVICE, childId: `33333333-3333-4333-8333-3333333333${String(child).padStart(2, "0")}` };
      for (let day = 0; day < 28; day += 1) {
        const today = new Date(at(MONDAY).getTime() + day * 86_400_000).toISOString().slice(0, 10);
        const { tiles } = await plan(db, today, device);
        // This child finishes a few tiles a day, a different few each day.
        for (const tile of tiles) {
          if ((day * 7 + child * 3 + tile.position) % 5 === 0) db.tables.assignments.find((a) => a.id === tile.assignmentId)!.status = "done";
        }
      }
      const weeks = new Map<unknown, Set<unknown>>();
      for (const row of db.tables.assignments) if (row.unit_id) (weeks.get(row.week_start) ?? weeks.set(row.week_start, new Set()).get(row.week_start)!).add(row.unit_id);
      for (const units of weeks.values()) {
        const tags = [...units].flatMap((unit) => tagsOf(db, unit));
        expect(new Set(tags).size).toBe(tags.length);
        together += units.size;
      }
    }
    expect(together).toBeGreaterThan(100);
  });

  it("keeps an unopened unit for a later day and never repeats a finished one", async () => {
    const db = commons();
    const monday = await plan(db, MONDAY);
    const tuesday = await plan(db, "2026-12-22");
    expect(unitOf(tuesday.tiles, "story")).toBe(unitOf(monday.tiles, "story"));

    db.tables.assignments.find((a) => a.id === tuesday.tiles.find((t) => t.cartridgeId === "story")!.assignmentId)!.status = "done";
    const wednesday = await plan(db, "2026-12-23");
    expect(unitOf(wednesday.tiles, "story")).toBeTruthy();
    expect(unitOf(wednesday.tiles, "story")).not.toBe(unitOf(monday.tiles, "story"));
    // The finished tile stays on Tuesday's wall, as done.
    expect((await plan(db, "2026-12-22")).tiles.find((t) => t.cartridgeId === "story")?.status).toBe("done");
  });

  it("chooses the child's reading band, and another band only when that one has nothing left", async () => {
    const db = commons();
    const young = { ...DEVICE, readingBand: "reads_alone" as const };
    expect(unitOf((await plan(db, MONDAY, young)).tiles, "story")).toBe(id("story-aesop-tortoise-hare"));
    const older = commons();
    expect(unitOf((await plan(older)).tiles, "story")).toBe(id("story-aesop-crow-pitcher"));
    finish(older, id("story-aesop-crow-pitcher"), "story", "2026-12-14");
    expect(unitOf((await plan(older, "2026-12-22")).tiles, "story")).toBe(id("story-aesop-tortoise-hare"));
  });

  it("lowers the doorstep of a tile skipped on three active days, opens it with the child's strongest lens, and locks nothing", async () => {
    const db = commons();
    const days = ["2026-12-14", "2026-12-15", "2026-12-16"];
    const wayfinding = assignmentIdFor(DEVICE.childId, days[0], "world", 0);
    finish(db, id("world-hokulea-wayfinding"), "world", days[0]); // an "explore" unit
    db.tables.sessions = days.map((day) => ({ child_id: DEVICE.childId, started_at: `${day}T20:00:00Z` }));
    db.tables.learning_events = ["look", "listen", "world", "story", "boat"].flatMap((cartridge) =>
      days.map((day) => ({ child_id: DEVICE.childId, cartridge_id: cartridge, outcome: "right", created_at: `${day}T20:05:00Z`, assignment_id: null, telemetry: {} })),
    );
    db.tables.learning_events.push({
      child_id: DEVICE.childId,
      cartridge_id: "world",
      outcome: "info",
      created_at: `${days[2]}T20:06:00Z`,
      assignment_id: wayfinding,
      telemetry: { chose_deeper: true },
    });

    const { tiles } = await plan(db);
    expect(tiles.map((t) => t.cartridgeId).sort()).toEqual(["boat", "listen", "look", "story", "wonder", "world"]);
    expect(tiles.filter((t) => t.lowerDoorstep).map((t) => t.cartridgeId)).toEqual(["wonder"]);
    const wonder = tiles.find((t) => t.cartridgeId === "wonder")!;
    expect(wonder.preferredLens).toBe("explore");
    expect(wonder.unitId).toBe(id("wonder-two-hulls")); // the "explore" unit, not the "build" one

    // Two skipped days are not three.
    const two = commons();
    two.tables.sessions = days.slice(0, 2).map((day) => ({ child_id: DEVICE.childId, started_at: `${day}T20:00:00Z` }));
    expect((await plan(two)).tiles.some((t) => t.lowerDoorstep)).toBe(false);
  });

  it("keeps a card as it was when the child opened it, even after the skipping has ended", async () => {
    const db = commons();
    db.tables.sessions = ["2026-12-14", "2026-12-15", "2026-12-16"].map((day) => ({ child_id: DEVICE.childId, started_at: `${day}T20:00:00Z` }));
    expect((await plan(db)).tiles.find((t) => t.cartridgeId === "wonder")?.lowerDoorstep).toBe(true);
    db.tables.learning_events = [{ child_id: DEVICE.childId, cartridge_id: "wonder", outcome: "miss", created_at: `${MONDAY}T20:01:00Z`, assignment_id: null, telemetry: {} }];
    expect((await plan(db)).tiles.find((t) => t.cartridgeId === "wonder")?.lowerDoorstep).toBe(true);
  });
});

describe("what a guardian rules out", () => {
  it("takes a disabled, zero-slot, unapproved or blackballed Cartridge off the wall at once, though today's assignment is there", async () => {
    const cases: Array<[string, (db: FakeDb) => void, string]> = [
      ["disabled", (db) => void (db.tables.family_cartridges = [{ family_id: DEVICE.familyId, child_id: null, cartridge_id: "look", enabled: false, slots_per_day: 1, settings: {} }]), "cartridge_disabled"],
      ["no slots", (db) => void (db.tables.family_cartridges = [{ family_id: DEVICE.familyId, child_id: null, cartridge_id: "look", enabled: true, slots_per_day: 0, settings: {} }]), "cartridge_disabled"],
      ["not approved", (db) => void (db.tables.cartridges.find((c) => c.id === "look")!.status = "dev_only"), "cartridge_not_approved"],
      ["blackballed", (db) => void (db.tables.blackballs = [ball({ cartridge_id: "look" })]), "blackballed"],
    ];
    for (const [what, arrange, code] of cases) {
      const db = commons();
      expect((await plan(db)).tiles).toHaveLength(6);
      arrange(db);
      const after = await plan(db);
      expect(after.tiles.map((t) => t.cartridgeId), what).not.toContain("look");
      expect(after.tiles, what).toHaveLength(5);
      expect(after.refusals.get("look"), what).toBe(code);
    }
  });

  it("changes a unit whose topic is blackballed for another, and leaves the tile off when there is none", async () => {
    const db = commons();
    const before = unitOf((await plan(db)).tiles, "world");
    const [topic, other] = before === id("world-pont-du-gard") ? ["ancient rome", id("world-hokulea-wayfinding")] : ["Hōkūleʻa", id("world-pont-du-gard")];
    db.tables.curriculum_units.find((u) => u.id === id("wonder-two-hulls"))!.subject_tags = ["double-hull"]; // free the shared tag
    db.tables.blackballs = [ball({ topic })];
    const swapped = await plan(db);
    expect(unitOf(swapped.tiles, "world")).toBe(other);

    db.tables.blackballs = [ball({ topic: "ancient rome" }), ball({ topic: "Hōkūleʻa" })];
    const none = await plan(db);
    expect(unitOf(none.tiles, "world")).toBeUndefined();
    expect(none.refusals.get("world")).toBe("blackballed");
    expect(none.tiles).toHaveLength(5);

    // Only the guardian who placed it can lift it; once lifted, the unit is allowed again.
    db.tables.blackballs.forEach((b) => (b.lifted_at = "2026-12-21T00:00:00Z"));
    expect(unitOf((await plan(db)).tiles, "world")).toBeTruthy();
  });

  it("never puts up a unit that touches a value point by itself, but keeps one a guardian has passed", async () => {
    const db = commons();
    for (const unit of db.tables.curriculum_units) if (unit.cartridge_id === "story") unit.values_points = [3];
    const without = await plan(db);
    expect(unitOf(without.tiles, "story")).toBeUndefined();
    expect(without.refusals.get("story")).toBe("no_unit_today");

    const passed = { id: "77777777-7777-4777-8777-777777777777", child_id: DEVICE.childId, cartridge_id: "story", unit_id: id("story-aesop-crow-pitcher"), scheduled_day: MONDAY, status: "live", policy: "passed", policy_notes: null, created_at: "2026-12-20T00:00:00Z" };
    db.tables.assignments.push(passed);
    expect((await plan(db)).tiles.find((t) => t.cartridgeId === "story")).toMatchObject({ assignmentId: passed.id, unitId: passed.unit_id });

    db.tables.blackballs = [ball({ point_number: 3 })];
    const ruledOut = await plan(db);
    expect(unitOf(ruledOut.tiles, "story")).toBeUndefined();
    expect(ruledOut.refusals.get("story")).toBe("blackballed");
  });

  it("does not show an assignment still in review, struck, or not yet passed by the gate", async () => {
    for (const over of [{ status: "review", policy: "passed" }, { status: "struck", policy: "passed" }, { status: "live", policy: "pending" }, { status: "live", policy: "blocked" }]) {
      const db = commons();
      for (const unit of db.tables.curriculum_units) if (unit.cartridge_id === "story") unit.values_points = [3];
      db.tables.assignments = [
        { id: "77777777-7777-4777-8777-777777777777", child_id: DEVICE.childId, cartridge_id: "story", unit_id: id("story-aesop-crow-pitcher"), scheduled_day: MONDAY, policy_notes: null, created_at: "2026-12-20T00:00:00Z", ...over },
      ];
      expect(unitOf((await plan(db)).tiles, "story"), JSON.stringify(over)).toBeUndefined();
    }
  });

  it("names Boat's own tables on its tile", async () => {
    const db = commons();
    const settings = { goods: [{ id: "jars", price: 5 }, { id: "salt", price: 6 }] };
    db.tables.family_cartridges = [{ family_id: DEVICE.familyId, child_id: DEVICE.childId, cartridge_id: "boat", enabled: true, slots_per_day: 1, settings }];
    const wall = await loadDailyWall(DEVICE, asDb(db), at(MONDAY));
    expect(wall.tiles.find((t) => t.cartridgeId === "boat")?.tagline).toBe("Harbor Market (5s & 6s)");
  });
});

describe("GET /api/kernel/wall", () => {
  const request = () => new NextRequest("https://quarktutor.org/api/kernel/wall");

  it("says { paired: false } to a screen with no device", async () => {
    askerMock.askerOf.mockResolvedValue({ db: null, device: null });
    const res = await wallGet(request());
    expect([res.status, res.headers.get("Cache-Control"), await res.json()]).toEqual([200, "no-store", { paired: false }]);
  });

  it("sends a paired device its wall, and 503 when the database cannot be read", async () => {
    const db = commons();
    askerMock.askerOf.mockResolvedValue({ db: asDb(db), device: DEVICE });
    const res = await wallGet(request());
    expect(res.status).toBe(200);
    expect(((await res.json()) as { tiles: unknown[] }).tiles).toHaveLength(6);

    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const table of ["cartridges", "family_cartridges", "blackballs", "curriculum_units", "assignments", "sessions", "learning_events"]) {
      db.failing = { table, op: "select" };
      const failed = await wallGet(request());
      expect([failed.status, await failed.json()], table).toEqual([503, { paired: true, error: "unavailable" }]);
    }
    quiet.mockRestore();
  });
});
