import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const askerMock = vi.hoisted(() => ({ askerOf: vi.fn() }));
vi.mock("@/kernel/turns/request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/kernel/turns/request")>()),
  askerOf: askerMock.askerOf,
}));

import { GET as sessionGet, POST as sessionPost } from "@/app/api/kernel/session/route";
import { POST as turnPost } from "@/app/api/kernel/turn/route";
import { INQUIRY_UNITS } from "@/cartridges/wall-cartridges";
import { assertPrivacySafeBoot, MAX_STATE_BYTES, type LearningEventInput } from "../bridge/protocol";
import { FakeDb, type Row } from "../testing/fake-db";
import {
  ageInYears,
  authenticateDevice,
  bootSession,
  commitTurn,
  deriveCartridgeSeed,
  DEVICE_COOKIE,
  endSession,
  hashDeviceToken,
  localDate,
  nextReview,
  nextSkillPlace,
  passedCheck,
  PersistError,
  readDeviceToken,
  type DeviceContext,
} from "./persist";

// ---------------------------------------------------------------------------------------------

const TOKEN = "device-token-0123456789abcdef";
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
const LOOK_UNIT = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-12-23T20:00:00.000Z"); // 10:00 on 23 December in Honolulu

function seeded(): FakeDb {
  const db = new FakeDb();
  db.tables.cartridges = [
    { id: "boat", title: "Boat", status: "approved", kind: "practice", domains: ["math"], skill_keys: ["math.times-3-4"] },
    { id: "look", title: "Look", status: "approved", kind: "exploration", domains: ["art"], skill_keys: [] },
  ];
  db.tables.curriculum_units = [
    {
      id: LOOK_UNIT,
      cartridge_id: "look",
      subject_tags: ["great-wave", "hokusai"],
      domains: ["art"],
      lens: "explore",
      reading_band: "chapter_books",
      values_points: [],
      approved: true,
      payload: { ...INQUIRY_UNITS.look, unitId: "look-from-the-commons" },
    },
  ];
  db.tables.skills = [{ key: "math.times-3-4" }];
  return db;
}

const event = (over: Partial<LearningEventInput> = {}): LearningEventInput => ({
  skillKeys: ["math.times-3-4"],
  mode: "practice",
  outcome: "right",
  hintsUsed: 0,
  durationMs: 5_000,
  inputMode: "type",
  childInput: "twelve",
  parentSummary: "Boat: bought 4 crates of Woven Rope at $3 ($12).",
  telemetry: { crates: 4, price: 3 },
  ...over,
});

const asDb = (db: FakeDb) => db as never;

async function booted(db: FakeDb, cartridgeId = "boat", at = NOW) {
  const result = await bootSession(DEVICE, cartridgeId, asDb(db), at);
  if (!("boot" in result.body)) throw new Error(`boot failed: ${JSON.stringify(result.body)}`);
  return result.body;
}

let tick = 0;
// Each turn a little later than the last, so the session's turns have an order.
const later = () => new Date(NOW.getTime() + ++tick * 1_000);

async function commit(db: FakeDb, sessionId: string, expectedRevision: number, over: Partial<LearningEventInput> = {}, extra: Row = {}) {
  return commitTurn(
    DEVICE,
    { sessionId, cartridgeId: "boat", requestId: `r-${expectedRevision}`, expectedRevision, nextState: { money: 24 + expectedRevision }, event: event(over), ...extra },
    asDb(db),
    later(),
  );
}

beforeEach(() => {
  tick = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  askerMock.askerOf.mockReset();
});

describe("device tokens", () => {
  const headers = (init: Record<string, string>) => new Headers(init);

  it("reads a bearer token or the quark_device cookie, and nothing else", () => {
    expect(readDeviceToken(headers({ authorization: `Bearer ${TOKEN}` }))).toBe(TOKEN);
    expect(readDeviceToken(headers({ authorization: `bearer   ${TOKEN}` }))).toBe(TOKEN);
    expect(readDeviceToken(headers({ cookie: `theme=calm; ${DEVICE_COOKIE}=${TOKEN}; other=1` }))).toBe(TOKEN);
    expect(readDeviceToken(headers({ cookie: `${DEVICE_COOKIE}=${encodeURIComponent(`${TOKEN}+/=`)}` }))).toBe(`${TOKEN}+/=`);

    expect(readDeviceToken(headers({}))).toBeNull();
    expect(readDeviceToken(headers({ authorization: `Basic ${TOKEN}` }))).toBeNull();
    expect(readDeviceToken(headers({ cookie: `not_${DEVICE_COOKIE}=${TOKEN}` }))).toBeNull();
    expect(readDeviceToken(headers({ authorization: "Bearer short" }))).toBeNull();
    expect(readDeviceToken(headers({ authorization: `Bearer ${"x".repeat(513)}` }))).toBeNull();
  });

  it("does not accept the cookie on a request another site caused, but does accept a bearer token", () => {
    expect(readDeviceToken(headers({ cookie: `${DEVICE_COOKIE}=${TOKEN}`, "sec-fetch-site": "cross-site" }))).toBeNull();
    expect(readDeviceToken(headers({ cookie: `${DEVICE_COOKIE}=${TOKEN}`, "sec-fetch-site": "same-origin" }))).toBe(TOKEN);
    expect(readDeviceToken(headers({ authorization: `Bearer ${TOKEN}`, "sec-fetch-site": "cross-site" }))).toBe(TOKEN);
  });

  it("hashes a token with SHA-256, in hex", () => {
    expect(hashDeviceToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("finds the paired device with its child and family, and no one for a revoked or unknown token", async () => {
    const db = new FakeDb();
    db.tables.devices = [
      {
        id: DEVICE.deviceId,
        family_id: DEVICE.familyId,
        child_id: DEVICE.childId,
        token_hash: hashDeviceToken(TOKEN),
        revoked_at: null,
        children: { reading: "chapter_books", birth_month: "2017-03-01", child_seed: `\\x${"07".repeat(32)}` },
        families: { timezone: "Pacific/Honolulu", family_seed: `\\x${"09".repeat(32)}` },
      },
    ];
    const found = await authenticateDevice(new Headers({ authorization: `Bearer ${TOKEN}` }), asDb(db));
    expect(found).toEqual(DEVICE);

    expect(await authenticateDevice(new Headers({ authorization: "Bearer some-other-token-0123456789" }), asDb(db))).toBeNull();
    db.tables.devices[0].revoked_at = "2026-12-01T00:00:00Z";
    expect(await authenticateDevice(new Headers({ authorization: `Bearer ${TOKEN}` }), asDb(db))).toBeNull();

    // No token: the database is not asked at all.
    const calls = db.calls.length;
    expect(await authenticateDevice(new Headers(), asDb(db))).toBeNull();
    expect(db.calls).toHaveLength(calls);
  });
});

describe("seeds, dates and ages", () => {
  it("derives an HMAC-SHA256 seed (RFC 4231, test case 2)", () => {
    expect(deriveCartridgeSeed(Buffer.from("Jefe"), "what do ya want for nothing?")).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
  });

  it("gives one child the same seed in a Cartridge every time, and a different one in every other Cartridge", () => {
    const look = deriveCartridgeSeed(DEVICE.childSeed, "look");
    expect(deriveCartridgeSeed(DEVICE.childSeed, "look")).toBe(look);
    expect(deriveCartridgeSeed(DEVICE.childSeed, "boat")).not.toBe(look);
    expect(deriveCartridgeSeed(DEVICE.familySeed, "look")).not.toBe(look);
    expect(look).toMatch(/^[0-9a-f]{64}$/);
    expect(look).not.toContain(DEVICE.childSeed.toString("hex"));
  });

  it("reads the date on the family's own clock", () => {
    const lateEveningUtc = new Date("2026-12-24T05:30:00Z");
    expect(localDate(lateEveningUtc, "Pacific/Honolulu")).toBe("2026-12-23");
    expect(localDate(lateEveningUtc, "UTC")).toBe("2026-12-24");
    expect(localDate(lateEveningUtc, "Not/AZone")).toBe("2026-12-24");
  });

  it("tells a Cartridge an age in whole years, never the birth month", () => {
    expect(ageInYears("2017-03-01", "2026-12-23")).toBe(9);
    expect(ageInYears("2017-03-01", "2027-02-28")).toBe(9);
    expect(ageInYears("2017-03-01", "2027-03-01")).toBe(10);
    expect(ageInYears("2026-11-01", "2026-12-23")).toBe(0);
    expect(ageInYears("", "2026-12-23")).toBe(0);
    expect(ageInYears("1990-01-01", "2026-12-23")).toBe(18);
  });
});

describe("the skill ladder and the review queue", () => {
  const turn = (mode: LearningEventInput["mode"], outcome: LearningEventInput["outcome"], hintsUsed = 0) => ({ mode, outcome, hintsUsed });

  it("moves a skill up one rung at a time and never down", () => {
    expect(nextSkillPlace("not_yet", turn("explore", "miss", 1), false)).toBe("practicing");
    expect(nextSkillPlace("not_yet", turn("practice", "right"), false)).toBe("practicing");
    expect(nextSkillPlace("practicing", turn("practice", "right"), false)).toBe("practicing");
    expect(nextSkillPlace("practicing", turn("check", "right"), false)).toBe("checked");
    expect(nextSkillPlace("not_yet", turn("check", "right"), false)).toBe("checked");
    expect(nextSkillPlace("checked", turn("check", "right"), true)).toBe("verified");

    // A check passed before its review is due is not delayed recall.
    expect(nextSkillPlace("checked", turn("check", "right"), false)).toBe("checked");
    // A clue used, or an answer that was not right, is not an unassisted pass.
    expect(nextSkillPlace("practicing", turn("check", "right", 1), false)).toBe("practicing");
    expect(nextSkillPlace("practicing", turn("check", "close"), false)).toBe("practicing");
    expect(nextSkillPlace("not_yet", turn("check", "miss"), false)).toBe("not_yet");
    // A tap that only moves on teaches nothing about the skill.
    expect(nextSkillPlace("not_yet", turn("explore", "info"), false)).toBe("not_yet");
    // Nothing moves down.
    expect(nextSkillPlace("verified", turn("check", "miss"), true)).toBe("verified");
    expect(nextSkillPlace("verified", turn("practice", "miss", 2), false)).toBe("verified");
    expect(nextSkillPlace("checked", turn("benchmark", "right"), false)).toBe("checked");

    expect(passedCheck(turn("check", "right"))).toBe(true);
    expect(passedCheck(turn("practice", "right"))).toBe(false);
  });

  it("schedules a first review for the next day, then stretches or shortens the gap", () => {
    const first = nextReview(null, true, NOW);
    expect(first).toMatchObject({ stability: 1, reps: 0, lapses: 0 });
    expect(first.dueAt.toISOString()).toBe("2026-12-24T20:00:00.000Z");

    const passed = nextReview(first, true, NOW);
    expect(passed).toMatchObject({ stability: 2.5, reps: 1, lapses: 0 });
    expect(passed.dueAt.getTime() - NOW.getTime()).toBe(2.5 * 86_400_000);

    const lapsed = nextReview({ stability: 10, reps: 3, lapses: 0 }, false, NOW);
    expect(lapsed).toMatchObject({ stability: 5, reps: 3, lapses: 1 });
    expect(lapsed.dueAt.toISOString()).toBe("2026-12-24T20:00:00.000Z");

    expect(nextReview({ stability: 300, reps: 9, lapses: 0 }, true, NOW).stability).toBe(365);
  });
});

describe("bootSession", () => {
  it("starts a session and returns a privacy-safe boot payload with per-Cartridge seeds", async () => {
    const db = seeded();
    const { sessionId, boot } = await booted(db);

    expect(db.tables.sessions).toMatchObject([{ id: sessionId, family_id: DEVICE.familyId, child_id: DEVICE.childId, device_id: DEVICE.deviceId }]);
    expect(() => assertPrivacySafeBoot(boot)).not.toThrow();
    expect(boot).toMatchObject({
      cartridgeId: "boat",
      today: "2026-12-23",
      readingBand: "chapter_books",
      ageBand: 9,
      sharedDaysPlayed: 1,
      state: {},
      revision: 0,
      assignment: { assignmentId: db.tables.assignments.find((row) => row.cartridge_id === "boat")!.id, lowerDoorstep: false },
      skills: { "math.times-3-4": { place: "not_yet", pKnown: 0.1 } },
      childSeed: deriveCartridgeSeed(DEVICE.childSeed, "boat"),
      familySeed: deriveCartridgeSeed(DEVICE.familySeed, "boat"),
    });

    // Nothing that names the child or the family is anywhere in what a Cartridge is given.
    const sent = JSON.stringify(boot);
    for (const secret of [DEVICE.childId, DEVICE.familyId, DEVICE.deviceId, "2017-03", DEVICE.childSeed.toString("hex"), DEVICE.familySeed.toString("hex")]) {
      expect(sent).not.toContain(secret);
    }

    const look = await booted(db, "look");
    expect(look.sessionId).toBe(sessionId); // the same sitting
    expect(look.boot.childSeed).not.toBe(boot.childSeed);
    expect(look.boot.familySeed).not.toBe(boot.familySeed);
    expect(look.boot.skills).toEqual({});
    expect(look.boot.assignment).toMatchObject({ unitId: "look-from-the-commons", lowerDoorstep: false, layers: INQUIRY_UNITS.look.layers });
    expect(look.boot.assignment!.assignmentId).toBe(db.tables.assignments.find((row) => row.cartridge_id === "look")!.id);
  });

  it("refuses with 403, starting no session, a Cartridge that is not approved, is turned off, or is blackballed", async () => {
    const off = { family_id: DEVICE.familyId, cartridge_id: "look", enabled: true, slots_per_day: 1, settings: {} };
    const ball = { family_id: DEVICE.familyId, cartridge_id: null, topic: null, point_number: null, lifted_at: null };
    const cases: Array<[string, (db: FakeDb) => void, string]> = [
      ["not approved", (db) => void (db.tables.cartridges[1].status = "dev_only"), "cartridge_not_approved"],
      ["off for the household", (db) => void (db.tables.family_cartridges = [{ ...off, child_id: null, enabled: false }]), "cartridge_disabled"],
      ["no slots a day", (db) => void (db.tables.family_cartridges = [{ ...off, child_id: null, slots_per_day: 0 }]), "cartridge_disabled"],
      ["off for this child", (db) => void (db.tables.family_cartridges = [{ ...off, child_id: null }, { ...off, child_id: DEVICE.childId, enabled: false }]), "cartridge_disabled"],
      ["the Cartridge blackballed", (db) => void (db.tables.blackballs = [{ ...ball, cartridge_id: "look" }]), "blackballed"],
      ["the unit's topic blackballed", (db) => void (db.tables.blackballs = [{ ...ball, topic: "Hokusai" }]), "blackballed"],
      [
        "a value point the unit touches blackballed",
        (db) => {
          db.tables.curriculum_units[0].values_points = [7];
          db.tables.assignments = [{ id: randomUUID(), child_id: DEVICE.childId, cartridge_id: "look", unit_id: LOOK_UNIT, scheduled_day: "2026-12-23", status: "live", policy: "passed", policy_notes: null, created_at: "2026-12-20T00:00:00Z" }];
          db.tables.blackballs = [{ ...ball, point_number: 7 }];
        },
        "blackballed",
      ],
    ];
    for (const [what, arrange, code] of cases) {
      const db = seeded();
      arrange(db);
      expect(await bootSession(DEVICE, "look", asDb(db), NOW), what).toMatchObject({ status: 403, body: { paired: true, error: code } });
      expect(db.tables.sessions ?? [], what).toHaveLength(0);
      expect((await bootSession(DEVICE, "boat", asDb(db), NOW)).status, `${what}: Boat still opens`).toBe(200);
    }

    // Turned off for the household but on for this child; and a blackball since lifted.
    const db = seeded();
    db.tables.family_cartridges = [{ ...off, child_id: null, enabled: false }, { ...off, child_id: DEVICE.childId }];
    db.tables.blackballs = [{ ...ball, topic: "Hokusai", lifted_at: "2026-12-20T00:00:00Z" }];
    expect((await bootSession(DEVICE, "look", asDb(db), NOW)).status).toBe(200);
  });

  it("will not boot a unit whose payload a card cannot teach", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const db = seeded();
    db.tables.curriculum_units[0].payload = { unitId: "broken", subjectKey: "x", skillKeys: [], layers: [] };
    expect(await bootSession(DEVICE, "look", asDb(db), NOW)).toMatchObject({ status: 404, body: { error: "no_unit_today" } });
    expect(quiet).toHaveBeenCalledTimes(1);
  });

  it("loads the saved state, the child's skills, and the settings (the child's own over the household's)", async () => {
    const db = seeded();
    db.tables.cartridge_states = [{ child_id: DEVICE.childId, family_id: DEVICE.familyId, cartridge_id: "boat", state: { money: 31 }, revision: 7 }];
    db.tables.skill_states = [{ child_id: DEVICE.childId, skill_key: "math.times-3-4", place: "checked", p_known: "0.6" }];
    db.tables.family_cartridges = [
      { family_id: DEVICE.familyId, cartridge_id: "boat", child_id: null, enabled: true, slots_per_day: 1, settings: { tables: [3, 4] } },
      { family_id: DEVICE.familyId, cartridge_id: "boat", child_id: DEVICE.childId, enabled: true, slots_per_day: 1, settings: { tables: [6, 7] } },
    ];
    const { boot } = await booted(db);
    expect(boot.state).toEqual({ money: 31 });
    expect(boot.revision).toBe(7);
    expect(boot.skills).toEqual({ "math.times-3-4": { place: "checked", pKnown: 0.6 } });
    expect(boot.settings).toEqual({ tables: [6, 7] });
  });

  it("resumes today's open session, and closes one left open on an earlier day as child_left", async () => {
    const db = seeded();
    db.tables.sessions = [
      { id: "yesterday", family_id: DEVICE.familyId, child_id: DEVICE.childId, device_id: DEVICE.deviceId, started_at: "2026-12-22T20:00:00.000Z", ended_at: null },
    ];
    const { sessionId, boot } = await booted(db);
    expect(sessionId).not.toBe("yesterday");
    expect(db.tables.sessions.find((row) => row.id === "yesterday")).toMatchObject({ ended_reason: "child_left", ended_at: NOW.toISOString() });
    expect(boot.sharedDaysPlayed).toBe(2);

    const again = await booted(db, "boat", new Date(NOW.getTime() + 3_600_000));
    expect(again.sessionId).toBe(sessionId);
    expect(db.tables.sessions).toHaveLength(2);
  });

  it("answers 404 for a Cartridge that is not registered and 400 for no Cartridge, starting no session", async () => {
    const db = seeded();
    expect(await bootSession(DEVICE, "nope", asDb(db), NOW)).toMatchObject({ status: 404, body: { paired: true, error: "unknown_cartridge" } });
    expect(await bootSession(DEVICE, "", asDb(db), NOW)).toMatchObject({ status: 400, body: { error: "bad_request" } });
    expect(await bootSession(DEVICE, 7, asDb(db), NOW)).toMatchObject({ status: 400 });
    expect(db.tables.sessions ?? []).toHaveLength(0);
  });
});

describe("commitTurn", () => {
  it("saves the state at the next revision and logs the turn", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);

    const first = await commit(db, sessionId, 0);
    expect(first).toEqual({ status: 200, body: { ok: true, revision: 1, sessionAction: "continue" } });
    const second = await commit(db, sessionId, 1, { outcome: "miss", hintsUsed: 1 });
    expect(second.body).toEqual({ ok: true, revision: 2, sessionAction: "continue" });

    expect(db.tables.cartridge_states).toMatchObject([{ child_id: DEVICE.childId, family_id: DEVICE.familyId, cartridge_id: "boat", revision: 2, state: { money: 25 } }]);
    expect(db.tables.learning_events).toHaveLength(2);
    expect(db.tables.learning_events[0]).toMatchObject({
      family_id: DEVICE.familyId,
      child_id: DEVICE.childId,
      session_id: sessionId,
      cartridge_id: "boat",
      skill_keys: ["math.times-3-4"],
      mode: "practice",
      outcome: "right",
      hints_used: 0,
      duration_ms: 5_000,
      rushed: false,
      input_mode: "type",
      child_input: "twelve",
      parent_summary: "Boat: bought 4 crates of Woven Rope at $3 ($12).",
      telemetry: { crates: 4, price: 3 },
    });
  });

  it("refuses a stale revision with 409 and the current revision, writing nothing", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    await commit(db, sessionId, 0);

    const stale = await commit(db, sessionId, 0);
    expect(stale).toMatchObject({ status: 409, body: { ok: false, revision: 1, sessionAction: "continue", code: "revision_mismatch" } });
    const ahead = await commit(db, sessionId, 5);
    expect(ahead).toMatchObject({ status: 409, body: { ok: false, revision: 1, code: "revision_mismatch" } });

    expect(db.tables.cartridge_states[0]).toMatchObject({ revision: 1, state: { money: 24 } });
    expect(db.tables.learning_events).toHaveLength(1);
  });

  it("lets exactly one of two commits that expect the same revision win", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    const [a, b] = await Promise.all([commit(db, sessionId, 0), commit(db, sessionId, 0)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(db.tables.cartridge_states).toHaveLength(1);
    expect(db.tables.cartridge_states[0].revision).toBe(1);
    expect(db.tables.learning_events).toHaveLength(1);
  });

  it("refuses a turn the contract does not allow with 400, before the database is touched", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    const before = db.calls.length;

    const refused: Array<[string, Promise<{ status: number; body: { code?: string; error?: string } }>]> = [
      ["state over 64 KB", commit(db, sessionId, 0, {}, { nextState: { blob: "x".repeat(MAX_STATE_BYTES) } })],
      ["state not an object", commit(db, sessionId, 0, {}, { nextState: [1, 2] })],
      ["summary over 240 characters", commit(db, sessionId, 0, { parentSummary: "s".repeat(241) })],
      ["no summary", commit(db, sessionId, 0, { parentSummary: "" })],
      ["free text in telemetry", commit(db, sessionId, 0, { telemetry: { note: "my name is  Pip" } })],
      ["an email in telemetry", commit(db, sessionId, 0, { telemetry: { who: "kid@example.com" } })],
      ["a mode the schema does not have", commit(db, sessionId, 0, { mode: "play" as never })],
      ["an outcome the schema does not have", commit(db, sessionId, 0, { outcome: "wrong" as never })],
      ["negative hints", commit(db, sessionId, 0, { hintsUsed: -1 })],
      ["a negative duration", commit(db, sessionId, 0, { durationMs: -5 })],
      ["a revision that is not a whole number", commit(db, sessionId, 0, {}, { expectedRevision: 1.5 })],
      ["no session id", commit(db, "not-a-uuid", 0)],
      ["no cartridge id", commit(db, sessionId, 0, {}, { cartridgeId: "" })],
    ];
    for (const [what, pending] of refused) {
      const result = await pending;
      expect(result.status, what).toBe(400);
      expect(result.body.code, what).toBe("bad_request");
      expect(result.body.error, what).toBeTruthy();
    }
    expect(await commitTurn(DEVICE, "not an object", asDb(db), NOW)).toMatchObject({ status: 400 });
    expect(db.calls).toHaveLength(before);
    expect(db.tables.learning_events ?? []).toHaveLength(0);
  });

  it("refuses a Cartridge that is not registered, another child's session, and a session that has ended", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);

    expect(await commit(db, sessionId, 0, {}, { cartridgeId: "nope" })).toMatchObject({ status: 404, body: { code: "unknown_cartridge" } });

    db.tables.sessions.push({ id: "44444444-4444-4444-8444-444444444444", child_id: "another-child", started_at: NOW.toISOString(), ended_at: null });
    expect(await commit(db, "44444444-4444-4444-8444-444444444444", 0)).toMatchObject({ status: 409, body: { code: "session_not_open" } });

    await endSession(DEVICE, { sessionId, reason: "done_today" }, asDb(db), NOW);
    expect(await commit(db, sessionId, 0)).toMatchObject({ status: 409, body: { ok: false, code: "session_not_open" } });
    expect(db.tables.learning_events ?? []).toHaveLength(0);
  });

  it("asks a rushing child to slow down at two rushed turns and ends the session calmly at four", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    const rushed = { outcome: "miss" as const, durationMs: 400, hintsUsed: 1 };

    const actions: string[] = [];
    for (let revision = 0; revision < 4; revision += 1) {
      const result = await commit(db, sessionId, revision, rushed);
      expect(result.status).toBe(200);
      actions.push(result.body.sessionAction);
    }
    expect(actions).toEqual(["continue", "slow_down", "slow_down", "end_session"]);
    expect(db.tables.learning_events.map((row) => row.rushed)).toEqual([true, true, true, true]);
    expect(db.tables.sessions[0]).toMatchObject({ ended_reason: "rushing" });
    expect(db.tables.sessions[0].ended_at).toBeTruthy();

    // The session is over: the next turn is not saved.
    expect(await commit(db, sessionId, 4, rushed)).toMatchObject({ status: 409, body: { code: "session_not_open" } });
  });

  it("counts rushing across the whole session, eases off for unrushed turns, and never counts a tap that moves on", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    const rushed = { outcome: "miss" as const, durationMs: 300 };
    const steady = { outcome: "right" as const, durationMs: 9_000 };

    const tally: string[] = [];
    for (const [revision, over] of [rushed, rushed, steady, steady, rushed, { outcome: "info" as const, durationMs: 0 }].entries()) {
      tally.push((await commit(db, sessionId, revision, over)).body.sessionAction);
    }
    // 1, 2, 1, 0, 1, 0
    expect(tally).toEqual(["continue", "slow_down", "continue", "continue", "continue", "continue"]);
    expect(db.tables.learning_events.map((row) => row.rushed)).toEqual([true, true, false, false, true, false]);
    expect(db.tables.sessions[0].ended_at ?? null).toBeNull();
  });

  it("walks a skill from not_yet to practicing, checked and verified, scheduling and advancing its review", async () => {
    const db = seeded();
    const { sessionId, boot } = await booted(db);
    expect(boot.skills["math.times-3-4"].place).toBe("not_yet");
    const place = () => db.tables.skill_states?.[0]?.place;

    await commit(db, sessionId, 0, { mode: "practice", outcome: "miss", hintsUsed: 1 });
    expect(place()).toBe("practicing");
    expect(db.tables.review_queue ?? []).toHaveLength(0);

    await commit(db, sessionId, 1, { mode: "check", outcome: "right", hintsUsed: 1 }); // a clue was used: not a pass
    expect(place()).toBe("practicing");

    await commit(db, sessionId, 2, { mode: "check", outcome: "right", hintsUsed: 0 });
    expect(place()).toBe("checked");
    expect(db.tables.review_queue).toMatchObject([
      { child_id: DEVICE.childId, family_id: DEVICE.familyId, cartridge_id: "boat", skill_key: "math.times-3-4", stability: 1, reps: 0, lapses: 0, check_payload: {} },
    ]);
    const firstDue = new Date(db.tables.review_queue[0].due_at as string).getTime();
    expect(firstDue).toBeGreaterThan(NOW.getTime() + 23 * 3_600_000);

    await commit(db, sessionId, 3, { mode: "check", outcome: "right" }); // not due yet: still checked
    expect(place()).toBe("checked");
    expect(db.tables.review_queue[0]).toMatchObject({ reps: 0 });

    db.tables.review_queue[0].due_at = new Date(NOW.getTime() - 60_000).toISOString(); // a day later, in effect
    await commit(db, sessionId, 4, { mode: "check", outcome: "right" });
    expect(place()).toBe("verified");
    expect(db.tables.review_queue[0]).toMatchObject({ stability: 2.5, reps: 1, lapses: 0 });
    expect(new Date(db.tables.review_queue[0].due_at as string).getTime()).toBeGreaterThan(NOW.getTime() + 2 * 86_400_000);

    db.tables.review_queue[0].due_at = new Date(NOW.getTime() - 60_000).toISOString();
    await commit(db, sessionId, 5, { mode: "check", outcome: "miss" }); // a due review, failed
    expect(place()).toBe("verified");
    expect(db.tables.review_queue[0]).toMatchObject({ stability: 1.25, reps: 1, lapses: 1 });
    expect(db.tables.skill_states[0].attempts).toBe(6);
    expect(db.tables.review_queue).toHaveLength(1);
  });

  it("leaves the ladder alone for a skill the catalog does not hold, and for a tap that only moves on", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    await commit(db, sessionId, 0, { skillKeys: ["art.perspective"] });
    await commit(db, sessionId, 1, { outcome: "info", durationMs: 0 });
    expect(db.tables.skill_states ?? []).toHaveLength(0);
    expect(db.tables.learning_events.map((row) => row.skill_keys)).toEqual([["art.perspective"], ["math.times-3-4"]]);
  });

  it("puts the state back when the turn cannot be logged, so the same turn can be sent again", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    await commit(db, sessionId, 0);

    db.failing = { table: "learning_events", op: "insert" };
    await expect(commit(db, sessionId, 1)).rejects.toThrow(PersistError);
    await expect(commit(db, sessionId, 1)).rejects.toThrow(/the state was put back/);
    expect(db.tables.cartridge_states[0]).toMatchObject({ revision: 1, state: { money: 24 } });
    expect(db.tables.learning_events).toHaveLength(1);

    db.failing = null;
    expect((await commit(db, sessionId, 1)).body).toMatchObject({ ok: true, revision: 2 });
  });

  it("removes a first state it could not log a turn for, rather than leaving it behind", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    db.failing = { table: "learning_events", op: "insert" };
    await expect(commit(db, sessionId, 0)).rejects.toThrow(PersistError);
    expect(db.tables.cartridge_states).toHaveLength(0);
  });

  it("still saves the turn when the skill ladder cannot be updated", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const db = seeded();
    const { sessionId } = await booted(db);
    db.failing = { table: "skill_states", op: "upsert" };
    expect((await commit(db, sessionId, 0)).body).toEqual({ ok: true, revision: 1, sessionAction: "continue" });
    expect(db.tables.learning_events).toHaveLength(1);
    expect(quiet).toHaveBeenCalledTimes(1);
  });

  it("keeps at most 500 characters of what the child typed", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    await commit(db, sessionId, 0, { childInput: "w".repeat(2_000) });
    expect(db.tables.learning_events[0].child_input).toHaveLength(500);
  });
});

describe("a turn and its assignment", () => {
  const assigned = async (db: FakeDb) => {
    const { sessionId, boot } = await booted(db);
    return { sessionId, assignmentId: boot.assignment!.assignmentId as string };
  };
  const row = (db: FakeDb) => db.tables.assignments.find((a) => a.cartridge_id === "boat")!;

  it("records the assignment on the turn, and marks it done when the question is answered", async () => {
    const db = seeded();
    const { sessionId, assignmentId } = await assigned(db);
    await commit(db, sessionId, 0, { outcome: "miss" }, { assignmentId });
    expect(db.tables.learning_events[0].assignment_id).toBe(assignmentId);
    expect(row(db).status).toBe("live");
    await commit(db, sessionId, 1, { outcome: "right" }, { assignmentId });
    expect(row(db).status).toBe("done");

    // Going on after that is still the same assignment, and it stays done.
    await commit(db, sessionId, 2, { outcome: "miss" }, { assignmentId });
    expect(db.tables.learning_events.map((e) => e.assignment_id)).toEqual([assignmentId, assignmentId, assignmentId]);
    expect(row(db).status).toBe("done");
  });

  it("is done too when the question is handed to a person", async () => {
    const db = seeded();
    const { sessionId, assignmentId } = await assigned(db);
    await commit(db, sessionId, 0, { outcome: "handoff" }, { assignmentId });
    expect(row(db).status).toBe("done");
  });

  it("does not take the word of a screen that names another child's assignment, or another Cartridge's", async () => {
    const db = seeded();
    const { sessionId } = await assigned(db);
    const theirs = randomUUID();
    db.tables.assignments.push({ id: theirs, child_id: "another-child", cartridge_id: "boat", status: "live" });
    const looks = randomUUID();
    db.tables.assignments.push({ id: looks, child_id: DEVICE.childId, cartridge_id: "look", status: "live" });
    for (const [revision, assignmentId] of [theirs, looks, "not-a-uuid", undefined].entries()) {
      expect((await commit(db, sessionId, revision, {}, { assignmentId })).status).toBe(200);
    }
    expect(db.tables.learning_events.map((e) => e.assignment_id)).toEqual([null, null, null, null]);
    expect(db.tables.assignments.filter((a) => a.status === "done")).toHaveLength(0);
  });
});

describe("endSession", () => {
  it("closes this child's open session as done_today or child_left, once", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    expect(await endSession(DEVICE, { sessionId, reason: "done_today" }, asDb(db), NOW)).toEqual({ status: 200, body: { ok: true, ended: true } });
    expect(db.tables.sessions[0]).toMatchObject({ ended_reason: "done_today", ended_at: NOW.toISOString() });
    expect((await endSession(DEVICE, { sessionId, reason: "child_left" }, asDb(db), NOW)).body).toEqual({ ok: true, ended: false });
    expect(db.tables.sessions[0].ended_reason).toBe("done_today");
  });

  it("refuses a reason only the Kernel may give, and a missing session", async () => {
    const db = seeded();
    const { sessionId } = await booted(db);
    expect((await endSession(DEVICE, { sessionId, reason: "rushing" }, asDb(db), NOW)).status).toBe(400);
    expect((await endSession(DEVICE, { sessionId, reason: "parent" }, asDb(db), NOW)).status).toBe(400);
    expect((await endSession(DEVICE, { reason: "done_today" }, asDb(db), NOW)).status).toBe(400);
    expect(db.tables.sessions[0].ended_at ?? null).toBeNull();
  });
});

describe("/api/kernel/session and /api/kernel/turn", () => {
  const request = (path: string, init?: { method?: string; body?: unknown; headers?: Record<string, string> }) =>
    new NextRequest(`https://quarktutor.org${path}`, {
      method: init?.method ?? "GET",
      headers: { "content-type": "application/json", ...init?.headers },
      ...(init?.body !== undefined && { body: JSON.stringify(init.body) }),
    });

  it("answers { paired: false } with HTTP 200 on a host with no database, and never asks one", async () => {
    for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"]) vi.stubEnv(name, "");
    const { askerOf } = await vi.importActual<typeof import("@/kernel/turns/request")>("@/kernel/turns/request");
    askerMock.askerOf.mockImplementation(askerOf);

    for (const res of [
      await sessionGet(request("/api/kernel/session")),
      await sessionGet(request("/api/kernel/session?cartridgeId=look", { headers: { authorization: `Bearer ${TOKEN}` } })),
      await sessionPost(request("/api/kernel/session", { method: "POST", body: { cartridgeId: "look" } })),
      await sessionPost(request("/api/kernel/session", { method: "POST", body: { action: "end", sessionId: randomUUID(), reason: "child_left" } })),
    ]) {
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(await res.json()).toEqual({ paired: false });
    }
  });

  it("refuses to save a turn for a screen that is not paired: 401", async () => {
    askerMock.askerOf.mockResolvedValue({ db: null, device: null });
    const res = await turnPost(request("/api/kernel/turn", { method: "POST", body: { sessionId: randomUUID(), cartridgeId: "boat", expectedRevision: 0, nextState: {}, event: event() } }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ ok: false, error: "This screen is not paired." });

    // A database with no device behind the request is still not paired.
    askerMock.askerOf.mockResolvedValue({ db: asDb(seeded()), device: null });
    expect((await turnPost(request("/api/kernel/turn", { method: "POST", body: {} }))).status).toBe(401);
  });

  it("boots, saves and refuses a stale turn for a paired device, over HTTP", async () => {
    const db = seeded();
    askerMock.askerOf.mockResolvedValue({ db: asDb(db), device: DEVICE });

    expect(await (await sessionGet(request("/api/kernel/session"))).json()).toEqual({ paired: true });
    expect(db.tables.sessions ?? []).toHaveLength(0); // asking whether the screen is paired writes nothing

    const bootRes = await sessionPost(request("/api/kernel/session", { method: "POST", body: { cartridgeId: "boat" } }));
    const boot = (await bootRes.json()) as { paired: boolean; sessionId: string; boot: { revision: number; childSeed: string } };
    expect(bootRes.status).toBe(200);
    expect(boot).toMatchObject({ paired: true, boot: { revision: 0, childSeed: deriveCartridgeSeed(DEVICE.childSeed, "boat") } });

    const viaGet = (await (await sessionGet(request("/api/kernel/session?cartridgeId=boat"))).json()) as { sessionId: string };
    expect(viaGet.sessionId).toBe(boot.sessionId);

    const turn = { sessionId: boot.sessionId, cartridgeId: "boat", requestId: "r", expectedRevision: 0, nextState: { money: 28 }, event: event() };
    const saved = await turnPost(request("/api/kernel/turn", { method: "POST", body: turn }));
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ ok: true, revision: 1, sessionAction: "continue" });

    const stale = await turnPost(request("/api/kernel/turn", { method: "POST", body: turn }));
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ ok: false, revision: 1, code: "revision_mismatch" });

    expect((await sessionPost(request("/api/kernel/session", { method: "POST", body: { cartridgeId: "nope" } }))).status).toBe(404);
    const ended = await sessionPost(request("/api/kernel/session", { method: "POST", body: { action: "end", sessionId: boot.sessionId, reason: "child_left" } }));
    expect(await ended.json()).toEqual({ paired: true, ok: true, ended: true });
  });

  it("answers 400 to a turn that is not JSON, and 503 when the database cannot be reached", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    askerMock.askerOf.mockResolvedValue({ db: asDb(seeded()), device: DEVICE });
    const notJson = new NextRequest("https://quarktutor.org/api/kernel/turn", { method: "POST", body: "{nope" });
    expect((await turnPost(notJson)).status).toBe(400);

    askerMock.askerOf.mockRejectedValue(new PersistError("Looking up the device failed", { code: "08006", message: "connection failure" }));
    const down = await turnPost(request("/api/kernel/turn", { method: "POST", body: {} }));
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ ok: false, error: "The turn could not be saved right now." });
    expect((await sessionGet(request("/api/kernel/session"))).status).toBe(503);
    expect((await sessionPost(request("/api/kernel/session", { method: "POST", body: { cartridgeId: "boat" } }))).status).toBe(503);
    expect(quiet).toHaveBeenCalled();
  });
});
