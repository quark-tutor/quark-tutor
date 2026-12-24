// `npm run wall:smoke` — proves the database wall end to end against Quark Tutor's own Postgres,
// Cloudflare R2, one live judge and Google text-to-speech. Run `npm run wall:seed` first.
//   1. The catalog: six approved Cartridges, two or more approved units for each Inquiry Cartridge,
//      and what a signed-in guardian can see of them.
//   2. The daily wall: rotation, one subject per week, recycling, and the lowered doorstep.
//   3. What a guardian rules out leaves the wall and is refused at boot, at once.
//   4. A unit from the Commons: its boot payload, its rubric, its assignment; and Boat's own tables.
//   5. Read-aloud from R2, in English and with ʻŌlelo Hawaiʻi sounds, whole and in byte ranges.
//
// The groups run at the same time, each with a made-up family of its own, on made-up dates in
// March 2027. It prints `Target: …` first and refuses to go on when the env file and QUARK_TARGET
// disagree. Every row it makes is named `zz-wall-smoke-…` and removed at the end, pass or fail; the
// seeded catalog and its clips are left as they are. No real child is read, written or named.
//
// Two more modes exist for checking a paired screen by hand in a browser, until a pairing screen does:
//   --pair-only --token=<a made-up token of 32+ characters>
//       makes a made-up family, child and device for that token, with Boat set to the 5s and 6s, and
//       leaves them in place. A browser whose `quark_device` cookie holds the token is then paired.
//   --cleanup-only
//       says what that screen saved, then removes all of it.

import { existsSync, rmSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

// Let Node's own TypeScript runner resolve the imports Next.js and Vitest use: extensionless
// relative ones, `@/…` from the repository root, and `next/server`.
const root = pathToFileURL(`${process.cwd()}/`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    const asked = specifier === "next/server" ? "next/server.js" : specifier.startsWith("@/") ? new URL(`${specifier.slice(2)}.ts`, root).href : specifier;
    try {
      return nextResolve(asked, context);
    } catch (err) {
      if ((asked.startsWith("./") || asked.startsWith("../")) && !/\.[a-z0-9]+$/i.test(asked)) return nextResolve(`${asked}.ts`, context);
      throw err;
    }
  },
});

const { announceTarget, scrubSecrets } = await import("../kernel/env/target.ts");
const { createPublishableSupabaseClient, createServiceSupabaseClient } = await import("../kernel/db/supabase.ts");
const { deleteR2Object, headR2Object } = await import("../kernel/storage/r2.ts");
const { assertPrivacySafeBoot } = await import("../kernel/bridge/protocol.ts");
const { boatGoodsFrom, formatBoatTradePrompt, INQUIRY_UNITS } = await import("../cartridges/wall-cartridges.ts");
const { CATALOG_UNITS, catalogUnitRowId } = await import("../cartridges/wall-catalog.ts");
const { loadDailyWall, planToday } = await import("../kernel/planner/wall-loader.ts");
const { weekStartOf } = await import("../kernel/planner/wall-composer.ts");
const { authenticateDevice, bootSession, commitTurn, hashDeviceToken } = await import("../kernel/turns/persist.ts");
const { handleJudgeRequest } = await import("../kernel/judge/service.ts");
const { CACHE_DIR, speechCacheKey, TUTOR_VOICE, WALL_AUDIO_DIR } = await import("../kernel/speech/google-cloud.ts");
const { speechR2Key, TTS_SOURCE_SLUG } = await import("../kernel/speech/clip-cache.ts");
const { GET: sayRoute } = await import("../app/api/speech/say/route.ts");
const { GET: wallRoute } = await import("../app/api/kernel/wall/route.ts");
const { NextRequest } = await import("next/server");

type Db = ReturnType<typeof createServiceSupabaseClient>;
type Device = NonNullable<Awaited<ReturnType<typeof authenticateDevice>>>;
type Row = Record<string, unknown>;

const PREFIX = "zz-wall-smoke-";
const run = randomUUID();
const WALL_IDS = ["look", "wonder", "listen", "world", "story", "boat"];
const INQUIRY_IDS = WALL_IDS.filter((id) => id !== "boat");
const FIVES_AND_SIXES = { goods: [{ id: "jars", price: 5, maxCrates: 9 }, { id: "salt", price: 6, maxCrates: 9 }], skillKeys: ["math.times-5-6"] };

const env = process.env;
const pairOnly = process.argv.includes("--pair-only");
const cleanupOnly = process.argv.includes("--cleanup-only");
const pairToken = process.argv.find((arg) => arg.startsWith("--token="))?.slice("--token=".length) ?? "";
const smokePassword = `Zz9!${randomBytes(24).toString("base64url")}`;
const tokens: string[] = [];
const scrub = (text: unknown) =>
  scrubSecrets(
    String(text),
    env.SUPABASE_SECRET_KEY, env.SUPABASE_DB_URL, env.R2_SECRET_ACCESS_KEY, env.R2_ACCESS_KEY_ID, env.R2_ACCOUNT_ID,
    env.ANTHROPIC_API_KEY, env.GEMINI_API_KEY, smokePassword, pairToken, ...tokens,
  );

let passed = 0;
let failed = 0;

function must(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
type ApiError = { code?: string; message?: string } | null;
function ok(error: ApiError, what: string): void {
  if (error) throw new Error(`${what} (${error.code ?? "no code"}: ${error.message ?? "no message"})`);
}

// One group of checks. Its lines are kept and printed together, because groups run side by side.
// A check that fails ends its own group and no other.
type Check = (name: string, body: () => Promise<string | void>) => Promise<void>;
async function group(title: string, body: (check: Check) => Promise<void>): Promise<string> {
  const lines = [`\n${title}`];
  class Failed extends Error {}
  try {
    await body(async (name, prove) => {
      try {
        const seen = await prove();
        passed += 1;
        lines.push(`  PASS  ${name}${seen ? `  [${scrub(seen)}]` : ""}`);
      } catch (error) {
        failed += 1;
        lines.push(`  FAIL  ${name}  [${scrub(error instanceof Error ? error.message : error)}]`);
        throw new Failed();
      }
    });
  } catch (error) {
    if (!(error instanceof Failed)) {
      failed += 1;
      lines.push(`  FAIL  the group stopped  [${scrub(error instanceof Error ? error.message : error)}]`);
    }
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------------
// A made-up family, and a day in its life
// ---------------------------------------------------------------------------------------------

const MONDAY = "2027-03-01";
const plusDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
// Ten in the morning in Honolulu, plus some minutes.
const at = (day: string, minutes = 0) => new Date(Date.parse(`${day}T20:00:00Z`) + minutes * 60_000);

async function makeFamily(db: Db, name: string, token = randomBytes(32).toString("base64url"), reading = "chapter_books"): Promise<Device> {
  tokens.push(token);
  const family = await db.from("families").insert({ name: `${PREFIX}${run}-${name}`, timezone: "Pacific/Honolulu" }).select("id").single();
  ok(family.error, "making the family");
  const child = await db
    .from("children")
    .insert({ family_id: family.data!.id, nickname: `${PREFIX}child`, birth_month: "2017-03-01", reading })
    .select("id")
    .single();
  ok(child.error, "making the child");
  const made = await db
    .from("devices")
    .insert({ family_id: family.data!.id, child_id: child.data!.id, label: `${PREFIX}device`, token_hash: hashDeviceToken(token) });
  ok(made.error, "making the device");
  const device = await authenticateDevice(new Headers({ authorization: `Bearer ${token}` }), db);
  must(device, "the new device did not authenticate");
  return device;
}

async function assign(db: Db, device: Device, day: string, cartridgeId: string, unitId: string | null): Promise<string> {
  const { data, error } = await db
    .from("assignments")
    .insert({
      family_id: device.familyId, child_id: device.childId, week_start: weekStartOf(day), scheduled_day: day,
      cartridge_id: cartridgeId, unit_id: unitId, status: "live", policy: "passed", policy_notes: { added_by: "wall-smoke" },
    })
    .select("id")
    .single();
  ok(error, "making an assignment");
  return data!.id as string;
}

async function boot(db: Db, device: Device, cartridgeId: string, now: Date) {
  const result = await bootSession(device, cartridgeId, db, now);
  must("boot" in result.body, `${cartridgeId} answered ${result.status}: ${JSON.stringify(result.body)}`);
  return result.body;
}

async function turn(db: Db, device: Device, cartridgeId: string, now: Date, event: Row, nextState: Row = { layerIndex: 0 }) {
  const { sessionId, boot: booted } = await boot(db, device, cartridgeId, now);
  const saved = await commitTurn(
    device,
    {
      sessionId, cartridgeId, assignmentId: booted.assignment?.assignmentId, requestId: "smoke", expectedRevision: booted.revision, nextState,
      event: { skillKeys: [], mode: cartridgeId === "boat" ? "practice" : "explore", outcome: "right", hintsUsed: 0, durationMs: 9_000, inputMode: "type", childInput: "an answer", parentSummary: "Wall smoke turn.", ...event },
    },
    db,
    new Date(now.getTime() + 60_000),
  );
  must(saved.status === 200, `the ${cartridgeId} turn answered ${saved.status}: ${JSON.stringify(saved.body)}`);
  return booted;
}

const slugOf = new Map(CATALOG_UNITS.map((unit) => [catalogUnitRowId(unit.payload.unitId), unit.payload.unitId]));
const tagsOf = new Map(CATALOG_UNITS.map((unit) => [catalogUnitRowId(unit.payload.unitId), unit.subjectTags]));

// ---------------------------------------------------------------------------------------------
// The five groups
// ---------------------------------------------------------------------------------------------

const catalog = (db: Db) => group("1. The catalog, and what a signed-in guardian sees of it", async (check) => {
  await check("the six Wonder Wall Cartridges are approved, with two or more approved units for each Inquiry Cartridge", async () => {
    const [cartridges, units] = await Promise.all([
      db.from("cartridges").select("id, status, kind").in("id", WALL_IDS),
      db.from("curriculum_units").select("cartridge_id").eq("approved", true).in("cartridge_id", INQUIRY_IDS),
    ]);
    ok(cartridges.error, "reading the Cartridges");
    ok(units.error, "reading the units");
    must(cartridges.data!.length === 6 && cartridges.data!.every((c) => c.status === "approved"), "not all six are registered and approved: run npm run wall:seed");
    const counts = INQUIRY_IDS.map((id) => [id, units.data!.filter((u) => u.cartridge_id === id).length] as const);
    must(counts.every(([, n]) => n >= 2), `too few units: ${counts.map(([id, n]) => `${id} ${n}`).join(", ")}`);
    return counts.map(([id, n]) => `${id} ${n}`).join(", ");
  });

  await check("a signed-in guardian sees every approved unit, and none that is not approved", async () => {
    const hidden = await db
      .from("curriculum_units")
      .insert({ cartridge_id: "look", reading_band: "fluent", subject_tags: [`${PREFIX}hidden`], payload: { unitId: `${PREFIX}${run}-hidden` }, approved: false })
      .select("id")
      .single();
    ok(hidden.error, "making an unapproved unit");
    const family = await db.from("families").insert({ name: `${PREFIX}${run}-guardian` }).select("id").single();
    ok(family.error, "making the guardian's family");
    // Created already confirmed, so no email is sent; the address is made up.
    const email = `${PREFIX}${run}@quarktutor.org`;
    const user = await db.auth.admin.createUser({ email, password: smokePassword, email_confirm: true });
    must(!user.error && user.data.user, `creating the visitor: ${user.error?.message}`);
    const guardian = await db.from("guardians").insert({ family_id: family.data!.id, auth_user_id: user.data.user.id, display_name: `${PREFIX}guardian` });
    ok(guardian.error, "making the guardian");
    const visitor = createPublishableSupabaseClient();
    const signedIn = await visitor.auth.signInWithPassword({ email, password: smokePassword });
    must(!signedIn.error, `signing in: ${signedIn.error?.message}`);

    const [seen, wanted, notApproved, theHidden] = await Promise.all([
      visitor.from("curriculum_units").select("id").in("cartridge_id", INQUIRY_IDS),
      db.from("curriculum_units").select("id").eq("approved", true).in("cartridge_id", INQUIRY_IDS),
      visitor.from("curriculum_units").select("id").eq("approved", false),
      db.from("curriculum_units").select("id").eq("id", hidden.data!.id),
    ]);
    for (const read of [seen, wanted, notApproved, theHidden]) ok(read.error, "reading the units");
    must(theHidden.data!.length === 1, "the unapproved unit was not there to be hidden");
    must(notApproved.data!.length === 0, `the guardian can see ${notApproved.data!.length} unapproved units`);
    must(seen.data!.length >= 10 && seen.data!.length === wanted.data!.length, `the guardian sees ${seen.data!.length} of ${wanted.data!.length} approved units`);
    return `${seen.data!.length} approved, 0 unapproved (1 exists)`;
  });
});

const daily = (db: Db) => group("2. The daily wall", async (check) => {
  const [device, skipper] = await Promise.all([makeFamily(db, "daily"), makeFamily(db, "skipper")]);

  await check("the tiles rotate by one each day, over two weeks, and two units that share a subject are never in one week", async () => {
    const orders: string[][] = [];
    for (let day = 0; day < 14; day += 1) {
      const today = plusDays(MONDAY, day);
      const { tiles } = await planToday(device, db, at(today));
      orders.push(tiles.map((tile) => tile.cartridgeId));
      if (day === 0) must(orders[0].length === 6, `the first wall has ${orders[0].length} tiles`);
      // On the first day this child finishes World's unit, so the next day needs a new one.
      const world = tiles.find((tile) => tile.cartridgeId === "world");
      if (day === 0 && world) ok((await db.from("assignments").update({ status: "done" }).eq("id", world.assignmentId)).error, "finishing World");
    }
    // Each day's order is the first day's, turned by one more place, less any tile that has no unit.
    const [first, second] = orders;
    orders.forEach((order, day) => {
      const turned = [...first.slice(day % 6), ...first.slice(0, day % 6)].filter((id) => order.includes(id));
      must(order.length >= 5 && order.join() === turned.join(), `day ${day + 1} is ${order.join(" ")}, not ${turned.join(" ")}`);
    });

    const { data, error } = await db.from("assignments").select("week_start, unit_id").eq("child_id", device.childId).not("unit_id", "is", null);
    ok(error, "reading the assignments");
    const weeks = new Map<string, Set<string>>();
    for (const row of data!) (weeks.get(row.week_start) ?? weeks.set(row.week_start, new Set()).get(row.week_start)!).add(row.unit_id);
    for (const [week, units] of weeks) {
      const tags = [...units].flatMap((id) => tagsOf.get(id) ?? []);
      must(new Set(tags).size === tags.length, `a subject is on the wall twice in the week of ${week}`);
      const slugs = [...units].map((id) => slugOf.get(id));
      must(!(slugs.includes("wonder-two-hulls") && slugs.includes("world-hokulea-wayfinding")), "both voyaging-canoe units are in one week");
    }
    return `${first.join(" ")}, then ${second.join(" ")}; ${data!.length} assignments in ${weeks.size} weeks, no subject twice`;
  });

  await check("a unit left unopened comes back on a later day, and a finished one does not", async () => {
    const { data, error } = await db.from("assignments").select("cartridge_id, unit_id, scheduled_day, status").eq("child_id", device.childId).order("scheduled_day");
    ok(error, "reading the assignments");
    const looks = data!.filter((row) => row.cartridge_id === "look");
    must(looks.length >= 7 && new Set(looks.slice(0, 7).map((row) => row.unit_id)).size === 1, "Look's unopened unit was not kept through the week");
    const done = data!.find((row) => row.status === "done")!;
    must(data!.filter((row) => row.unit_id === done.unit_id).length === 1, "the finished unit was scheduled again");
    return `unopened: ${slugOf.get(looks[0].unit_id)} on ${looks.filter((row) => row.unit_id === looks[0].unit_id).length} days; finished: ${slugOf.get(done.unit_id)} on 1 day`;
  });

  await check("three active days without Wonder lower its doorstep and open it with the child's strongest lens; every other tile stays", async () => {
    const lastWeek = MONDAY;
    await assign(db, skipper, lastWeek, "world", catalogUnitRowId("world-hokulea-wayfinding")); // an "explore" unit
    await turn(db, skipper, "world", at(lastWeek), {});
    await turn(db, skipper, "world", at(lastWeek, 5), { outcome: "info", durationMs: 0, inputMode: "tap", telemetry: { chose_deeper: true } });
    // Tries that finish nothing: World has one more unit, and it must still be there next week.
    await turn(db, skipper, "world", at(plusDays(lastWeek, 1)), { outcome: "miss" });
    for (const id of ["look", "listen", "story", "boat", "world"]) await turn(db, skipper, id, at(plusDays(lastWeek, 2), 3), { outcome: "miss" });

    const { tiles } = await planToday(skipper, db, at(plusDays(lastWeek, 7)));
    const wonder = tiles.find((tile) => tile.cartridgeId === "wonder")!;
    must(tiles.length === 6, `${tiles.length} tiles on the wall, not 6`);
    must(tiles.filter((tile) => tile.lowerDoorstep).length === 1 && wonder.lowerDoorstep, `lowered: ${tiles.filter((tile) => tile.lowerDoorstep).map((tile) => tile.cartridgeId).join(", ") || "none"}`);
    must(wonder.preferredLens === "explore", `Wonder's lens is ${wonder.preferredLens}`);
    must(slugOf.get(wonder.unitId!) === "wonder-two-hulls", `Wonder opened with ${slugOf.get(wonder.unitId!)}`);
    const { boot: opened } = await boot(db, skipper, "wonder", at(plusDays(lastWeek, 7), 1));
    must(opened.assignment?.lowerDoorstep === true && Array.isArray(opened.assignment.doorstepPhrases), "the card was not told to open with its shorter passage");
    return "Wonder lowered, lens explore, wonder-two-hulls; 6 tiles, none locked";
  });
});

const governance = (db: Db) => group("3. What a guardian rules out (rules 2 and 5)", async (check) => {
  const token = randomBytes(32).toString("base64url");
  const device = await makeFamily(db, "rules", token);
  const guardian = await db.from("guardians").insert({ family_id: device.familyId, display_name: `${PREFIX}guardian` }).select("id").single();
  ok(guardian.error, "making the guardian");
  // The wall as the screen itself asks for it, today.
  const wall = async () => {
    const res = await wallRoute(new NextRequest("http://localhost/api/kernel/wall", { headers: { authorization: `Bearer ${token}` } }));
    must(res.status === 200, `the wall answered ${res.status}`);
    const body = (await res.json()) as { tiles: { cartridgeId: string }[] };
    const sent = JSON.stringify(body);
    must(![device.childId, device.familyId, device.deviceId, `${PREFIX}child`].some((secret) => sent.includes(secret)), "the wall names the child or the family");
    return body.tiles.map((tile) => tile.cartridgeId);
  };
  const refused = async (cartridgeId: string, code: string) => {
    const [ids, booted] = await Promise.all([wall(), bootSession(device, cartridgeId, db)]);
    must(!ids.includes(cartridgeId), `${cartridgeId} is still on the wall`);
    must(booted.status === 403 && "error" in booted.body && booted.body.error === code, `boot answered ${booted.status} ${JSON.stringify(booted.body)}`);
    return `off the wall (${ids.length} tiles left), boot 403 ${code}`;
  };
  const restored = async (cartridgeId: string) => {
    const [ids, booted] = await Promise.all([wall(), bootSession(device, cartridgeId, db)]);
    must(ids.includes(cartridgeId) && booted.status === 200, `${cartridgeId} did not come back (boot ${booted.status})`);
  };
  const blackball = async (what: Row) => {
    const { data, error } = await db.from("blackballs").insert({ family_id: device.familyId, placed_by: guardian.data!.id, ...what }).select("id").single();
    ok(error, "placing the blackball");
    return async () => ok((await db.from("blackballs").update({ lifted_at: new Date().toISOString() }).eq("id", data!.id)).error, "lifting the blackball");
  };

  await check("a tile turned off in family_cartridges leaves the wall and will not boot; turned on for this child, it is back", async () => {
    must((await wall()).length === 6, "the wall did not start with 6 tiles");
    ok((await db.from("family_cartridges").insert({ family_id: device.familyId, cartridge_id: "look", enabled: false })).error, "turning Look off");
    const off = await refused("look", "cartridge_disabled");
    ok((await db.from("family_cartridges").insert({ family_id: device.familyId, child_id: device.childId, cartridge_id: "look", enabled: true })).error, "turning Look on for the child");
    await restored("look");
    ok((await db.from("family_cartridges").update({ slots_per_day: 0 }).eq("child_id", device.childId)).error, "setting no slots");
    await refused("look", "cartridge_disabled");
    ok((await db.from("family_cartridges").delete().eq("family_id", device.familyId)).error, "clearing the lineup");
    return `${off}; no slots does the same`;
  });

  await check("a blackballed Cartridge leaves the wall and will not boot, until it is lifted", async () => {
    const lift = await blackball({ cartridge_id: "story" });
    const seen = await refused("story", "blackballed");
    await lift();
    await restored("story");
    return seen;
  });

  await check("a blackballed topic takes away every unit about it", async () => {
    const lifts = [await blackball({ topic: "Ancient Rome" }), await blackball({ topic: "hokulea" })];
    const seen = await refused("world", "blackballed");
    for (const lift of lifts) await lift();
    await restored("world");
    return `"Ancient Rome" and "hokulea": World ${seen}`;
  });

  await check("a unit that touches a value point waits for a passed assignment, and a blackball on that point stops it", async () => {
    // values_points is not seeded yet: borrow a number if there is one, else make one and take it away again.
    const known = await db.from("values_points").select("number").limit(1);
    ok(known.error, "reading values_points");
    let point = known.data![0]?.number as number | undefined;
    if (point === undefined) {
      point = 24;
      ok((await db.from("values_points").insert({ number: point, area: "smoke", name: `${PREFIX}point`, kid_question: "smoke" })).error, "making a value point");
    }
    const contested = await db
      .from("curriculum_units")
      .insert({ cartridge_id: "story", reading_band: "chapter_books", subject_tags: [`${PREFIX}contested`], values_points: [point], payload: { ...INQUIRY_UNITS.story, unitId: `${PREFIX}${run}-contested` }, approved: true })
      .select("id")
      .single();
    ok(contested.error, "making a contested unit");
    // On its own the wall never picks it, even when it is all that is left.
    const day = plusDays(MONDAY, 21);
    for (const slug of ["story-aesop-crow-pitcher", "story-aesop-tortoise-hare"]) {
      const id = await assign(db, device, plusDays(MONDAY, 14), "story", catalogUnitRowId(slug));
      ok((await db.from("assignments").update({ status: "done" }).eq("id", id)).error, "finishing a story");
    }
    const alone = await planToday(device, db, at(day));
    must(!alone.tiles.some((tile) => tile.cartridgeId === "story"), "the wall picked a contested unit by itself");
    await assign(db, device, day, "story", contested.data!.id);
    const given = await planToday(device, db, at(day));
    must(given.tiles.find((tile) => tile.cartridgeId === "story")?.unitId === contested.data!.id, "a passed assignment was not shown");
    const lift = await blackball({ point_number: point });
    const [after, booted] = await Promise.all([planToday(device, db, at(day)), bootSession(device, "story", db, at(day))]);
    must(!after.tiles.some((tile) => tile.cartridgeId === "story") && booted.status === 403, `after the blackball: boot ${booted.status}`);
    await lift();
    return "never picked alone; shown once passed; blackballed: off the wall, boot 403";
  });
});

const teaching = (db: Db) => group("4. A unit from the Commons, and Boat's own tables", async (check) => {
  const device = await makeFamily(db, "teach");
  const now = at(MONDAY);
  const slug = "look-athens-two-hands";
  const unit = CATALOG_UNITS.find((u) => u.payload.unitId === slug)!.payload;
  const layer = unit.layers[0];

  await check("Look boots a unit that is not its built-in card, in a payload that names no one", async () => {
    const assignmentId = await assign(db, device, MONDAY, "look", catalogUnitRowId(slug));
    const { boot: booted } = await boot(db, device, "look", now);
    assertPrivacySafeBoot(booted);
    const sent = JSON.stringify(booted);
    must(![device.childId, device.familyId, device.deviceId, `${PREFIX}child`, "2017-03"].some((secret) => sent.includes(secret)), "the payload names the child or the family");
    must(booted.assignment?.unitId === slug && slug !== INQUIRY_UNITS.look.unitId, `the unit is ${booted.assignment?.unitId}`);
    must(booted.assignment.assignmentId === assignmentId && booted.assignment.lowerDoorstep === false, "the assignment is not today's");
    must(isDeepStrictEqual(booted.assignment.layers, JSON.parse(JSON.stringify(unit.layers))), "the layers are not the catalog's");
    return `${slug}, not ${INQUIRY_UNITS.look.unitId}`;
  });

  await check("the live judge uses the unit's rubric: the idea passes, a description does not", async () => {
    const ask = (childAnswer: string) =>
      handleJudgeRequest(
        { prompt: layer.question, acceptedAnswers: layer.accepted, childAnswer, hintsShown: [], cardText: layer.phrases.join(" "), rubric: layer.rubric },
        { caller: { familyId: device.familyId, deviceId: device.deviceId }, db },
      );
    const [idea, describes] = await Promise.all([ask("plato thinks the real answers are up in ideas you cant see and aristotle says look at the stuff around you"), ask("two guys in robes")]);
    must(idea.status === 200 && describes.status === 200, "the judge refused the request");
    must(!idea.body.fallbackUsed && !describes.body.fallbackUsed, `a fallback judged (${idea.body.source}, ${describes.body.source})`);
    must(idea.body.verdict === "right", `the idea was judged ${idea.body.verdict}`);
    must(describes.body.verdict === "not_yet", `"two guys in robes" was judged ${describes.body.verdict}`);
    const cost = [idea, describes].flatMap((handled) => handled.outcome!.attempts).reduce((sum, attempt) => sum + (attempt.usage?.costUsd ?? 0), 0);
    return `right, and not_yet for "two guys in robes"; ${idea.body.source}, $${cost.toFixed(6)}`;
  });

  await check("the turn records its assignment, and answering finishes it", async () => {
    const booted = await turn(db, device, "look", at(MONDAY, 2), { skillKeys: unit.skillKeys }, { unitId: slug, layerIndex: 0, hintsShown: 0, layerCleared: true });
    const [events, row] = await Promise.all([
      db.from("learning_events").select("assignment_id, outcome").eq("child_id", device.childId).eq("cartridge_id", "look"),
      db.from("assignments").select("status").eq("id", booted.assignment!.assignmentId as string).single(),
    ]);
    ok(events.error, "reading the turns");
    ok(row.error, "reading the assignment");
    must(events.data!.length === 1 && events.data![0].assignment_id === booted.assignment!.assignmentId, "the turn does not name its assignment");
    must(row.data!.status === "done", `the assignment is ${row.data!.status}`);
    const { boot: again } = await boot(db, device, "look", at(MONDAY, 4));
    must(again.assignment?.unitId === slug && again.state.layerCleared === true, "the finished card did not open where it was left");
    const wall = await loadDailyWall(device, db, at(MONDAY, 5));
    must(wall.tiles.find((tile) => tile.cartridgeId === "look")?.status === "done", "the wall does not show it as done");
    return "assignment_id saved, assignment done, tile done, card resumes";
  });

  await check("Boat boots with the 5s and 6s this family set", async () => {
    ok((await db.from("family_cartridges").insert({ family_id: device.familyId, cartridge_id: "boat", settings: FIVES_AND_SIXES })).error, "setting Boat's goods");
    const { boot: booted } = await boot(db, device, "boat", at(MONDAY, 6));
    const goods = boatGoodsFrom(booted.settings);
    must(goods.map((good) => good.price).join() === "5,6", `prices ${goods.map((good) => good.price).join()}`);
    const wall = await loadDailyWall(device, db, at(MONDAY, 7));
    const tagline = wall.tiles.find((tile) => tile.cartridgeId === "boat")?.tagline;
    must(tagline === "Harbor Market (5s & 6s)", `the tile says ${tagline}`);
    return `${goods.map((good) => `${good.name} $${good.price}`).join(", ")}; tile: ${tagline}`;
  });
});

// A trade no family's settings are likely to make, so it can be made new and taken away each run.
const RARE_TRADE = formatBoatTradePrompt("Clay Jars", 12, 11);
const RARE_HASH = speechCacheKey(TUTOR_VOICE, RARE_TRADE, true);

const speaking = (db: Db) => group("5. Read-aloud from Cloudflare R2", async (check) => {
  const token = randomBytes(32).toString("base64url");
  const device = await makeFamily(db, "speech", token);
  const say = async (text: string, headers: Record<string, string> = {}) => {
    const res = await sayRoute(new NextRequest(`http://localhost/api/speech/say?text=${encodeURIComponent(text)}&ipa=1`, { headers }));
    return { status: res.status, headers: res.headers, bytes: new Uint8Array(await res.arrayBuffer()) };
  };
  const isMp3 = (b: Uint8Array) => (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || String.fromCharCode(...b.subarray(0, 3)) === "ID3";
  const lineOf = (slug: string) => {
    const layer = CATALOG_UNITS.find((u) => u.payload.unitId === slug)!.payload.layers[0];
    return [...layer.phrases, layer.question].join(" ");
  };
  const calls = async () => {
    const { count, error } = await db.from("spend_ledger").select("id", { count: "exact", head: true }).eq("kind", "tts_generate");
    ok(error, "reading the ledger");
    return count ?? 0;
  };
  const forgetLocally = (hash: string) => rmSync(join(CACHE_DIR, `${hash}.mp3`), { force: true });

  for (const [what, slug, leastIpa] of [["English", "story-aesop-tortoise-hare", 0], ["ʻŌlelo Hawaiʻi", "world-hokulea-wayfinding", 1]] as const) {
    await check(`${what}: a database-only line streams from R2 to an unpaired visitor, whole and in ranges, with no new synthesis`, async () => {
      const text = lineOf(slug);
      const hash = speechCacheKey(TUTOR_VOICE, text, true);
      must(!existsSync(join(WALL_AUDIO_DIR, `${hash}.mp3`)), "the clip is one of the site's own");
      forgetLocally(hash);
      const before = await calls();
      const [first, again] = [await say(text), await say(text)];
      const range = await say(text, { range: "bytes=0-1" });
      const middle = await say(text, { range: "bytes=1000-1999" });
      for (const res of [first, again, range, middle]) {
        must(res.headers.get("X-Speech-Cache") === "HIT" && res.headers.get("X-Speech-Cache-Source") === "r2", `${res.status} ${res.headers.get("X-Speech-Cache")} from ${res.headers.get("X-Speech-Cache-Source")}`);
        must(res.headers.get("Content-Type") === "audio/mpeg", "not audio/mpeg");
      }
      must(first.status === 200 && again.status === 200 && isMp3(first.bytes) && first.bytes.length > 5_000, "the clip is not a whole MP3");
      must(range.status === 206 && range.bytes.length === 2 && range.headers.get("Content-Range") === `bytes 0-1/${first.bytes.length}`, `the first range answered ${range.status} ${range.headers.get("Content-Range")}`);
      must(middle.status === 206 && Buffer.compare(Buffer.from(middle.bytes), Buffer.from(first.bytes.subarray(1_000, 2_000))) === 0, "the middle range is not those bytes");
      const ipa = Number(first.headers.get("X-Hawaiian-Ipa-Count"));
      must(ipa >= leastIpa, `${ipa} Hawaiian sounds`);
      must((await calls()) === before && !existsSync(join(CACHE_DIR, `${hash}.mp3`)), "a clip was synthesized");
      return `${Math.round(first.bytes.length / 1024)} KB, 200 and 206, HIT from r2 four times, ${ipa} Hawaiian words, 0 text-to-speech calls`;
    });
  }

  await check("a line no approved unit holds is refused with 404, paired or not", async () => {
    const text = "Read this unapproved sentence aloud.";
    const [visitor, paired] = await Promise.all([say(text), say(text, { authorization: `Bearer ${token}` })]);
    must(visitor.status === 404 && paired.status === 404, `answered ${visitor.status} and ${paired.status}`);
  });

  await check("a clip that exists nowhere is refused to a visitor, made once for a paired device, and read from R2 after that", async () => {
    forgetLocally(RARE_HASH);
    await deleteR2Object(speechR2Key(RARE_HASH));
    const visitor = await say(RARE_TRADE);
    must(visitor.status === 503, `a visitor was answered ${visitor.status}`);
    const made = await say(RARE_TRADE, { authorization: `Bearer ${token}` });
    must(made.status === 200 && made.headers.get("X-Speech-Cache") === "MISS" && isMp3(made.bytes), `the paired device was answered ${made.status} ${made.headers.get("X-Speech-Cache")}`);
    forgetLocally(RARE_HASH);
    const [after, listed, ledger] = await Promise.all([
      say(RARE_TRADE),
      db.from("content_items").select("media_type, license, r2_key, approved").eq("source_slug", TTS_SOURCE_SLUG).eq("external_id", RARE_HASH).single(),
      db.from("spend_ledger").select("provider, units, cost_usd, device_id").eq("family_id", device.familyId).eq("kind", "tts_generate"),
    ]);
    must(after.status === 200 && after.headers.get("X-Speech-Cache-Source") === "r2" && after.bytes.length === made.bytes.length, "it was not read back from R2");
    ok(listed.error, "reading content_items");
    must(listed.data!.r2_key === speechR2Key(RARE_HASH) && listed.data!.media_type === "audio" && listed.data!.approved, "content_items does not list it");
    ok(ledger.error, "reading the ledger");
    must(ledger.data!.length === 1 && ledger.data![0].device_id === device.deviceId, `${ledger.data!.length} ledger lines`);
    return `visitor 503; paired MISS then HIT from r2; 1 content_items row; 1 ledger line, ${ledger.data![0].units} characters, $${Number(ledger.data![0].cost_usd).toFixed(6)}`;
  });
});

// ---------------------------------------------------------------------------------------------
// Cleanup: this run's rows, and any an interrupted run left under the same prefix
// ---------------------------------------------------------------------------------------------

const cleanup = (db: Db) => group("Cleanup", async (check) => {
  await check("nothing temporary is left, and the catalog is as it was", async () => {
    const families = await db.from("families").select("id").like("name", `${PREFIX}%`);
    ok(families.error, "reading the smoke families");
    const familyIds = families.data!.map((row) => row.id as string);
    if (familyIds.length > 0) {
      // The ledger keeps a line when its family is deleted, so the smoke's lines go first.
      ok((await db.from("spend_ledger").delete().in("family_id", familyIds)).error, "deleting ledger lines");
      ok((await db.from("families").delete().in("id", familyIds)).error, "deleting families");
    }
    const steps = await Promise.all([
      db.from("curriculum_units").delete().like("payload->>unitId", `${PREFIX}%`),
      db.from("values_points").delete().eq("name", `${PREFIX}point`),
      db.from("content_items").delete().eq("source_slug", TTS_SOURCE_SLUG).eq("external_id", RARE_HASH),
      deleteR2Object(speechR2Key(RARE_HASH)).then(() => ({ error: null })),
    ]);
    for (const step of steps) ok(step.error, "deleting a smoke row");
    rmSync(join(CACHE_DIR, `${RARE_HASH}.mp3`), { force: true });
    const users = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    must(!users.error, `listing the visitors: ${users.error?.message}`);
    for (const user of users.data.users.filter((u) => u.email?.startsWith(PREFIX))) {
      const removed = await db.auth.admin.deleteUser(user.id);
      must(!removed.error, `deleting the visitor: ${removed.error?.message}`);
    }

    const counts = await Promise.all([
      db.from("families").select("id").like("name", `${PREFIX}%`),
      db.from("children").select("id").like("nickname", `${PREFIX}%`),
      db.from("devices").select("id").like("label", `${PREFIX}%`),
      db.from("guardians").select("id").like("display_name", `${PREFIX}%`),
      db.from("curriculum_units").select("id").like("payload->>unitId", `${PREFIX}%`),
      db.from("values_points").select("number").eq("name", `${PREFIX}point`),
      ...["assignments", "sessions", "learning_events", "cartridge_states", "blackballs", "family_cartridges", "spend_ledger"].map((table) =>
        db.from(table).select("family_id").in("family_id", familyIds.length ? familyIds : [randomUUID()]),
      ),
    ]);
    let left = 0;
    for (const read of counts) {
      ok(read.error, "counting what is left");
      left += read.data!.length;
    }
    must(left === 0 && !(await headR2Object(speechR2Key(RARE_HASH))), `${left} rows are left`);
    const catalogUnits = await db.from("curriculum_units").select("id").in("id", [...slugOf.keys()]).eq("approved", true);
    ok(catalogUnits.error, "reading the catalog");
    must(cleanupOnly || catalogUnits.data!.length === slugOf.size, `${catalogUnits.data!.length} of ${slugOf.size} catalog units are left`);
    return `${familyIds.length} smoke families removed, 0 rows left in ${counts.length} tables, ${catalogUnits.data!.length} catalog units in place`;
  });
});

// What a hand-paired screen saved, read back before it is removed.
const savedByHand = (db: Db) => group("What the paired screen saved", async (check) => {
  await check("the made-up family's rows are read back", async () => {
    const families = await db.from("families").select("id").like("name", `${PREFIX}%`);
    ok(families.error, "reading the smoke families");
    const ids = families.data!.map((row) => row.id as string);
    if (ids.length === 0) return "no smoke family is there";
    const [assignments, turns, states, sessions, ledger] = await Promise.all([
      db.from("assignments").select("id, scheduled_day, cartridge_id, unit_id, status").in("family_id", ids).order("cartridge_id"),
      db.from("learning_events").select("cartridge_id, outcome, skill_keys, assignment_id").in("family_id", ids).order("created_at"),
      db.from("cartridge_states").select("cartridge_id, revision").in("family_id", ids),
      db.from("sessions").select("ended_reason").in("family_id", ids),
      db.from("spend_ledger").select("kind, provider, units, cost_usd").in("family_id", ids),
    ]);
    for (const read of [assignments, turns, states, sessions, ledger]) ok(read.error, "reading back");
    const lines = [
      ...assignments.data!.map((a) => `assignment: ${a.scheduled_day} ${a.cartridge_id} ${slugOf.get(a.unit_id) ?? "(no unit)"}, ${a.status}`),
      ...turns.data!.map((t) => `turn: ${t.cartridge_id} ${t.outcome}, ${t.skill_keys.join(" ")}, assignment ${assignments.data!.some((a) => a.id === t.assignment_id) ? "recorded" : "MISSING"}`),
      ...states.data!.map((s) => `saved state: ${s.cartridge_id} at revision ${s.revision}`),
      ...sessions.data!.map((s) => `session: ${s.ended_reason ?? "open"}`),
      ...ledger.data!.map((l) => `ledger: ${l.kind} ${l.provider}, ${l.units} units, $${Number(l.cost_usd).toFixed(6)}`),
    ];
    return `\n        ${lines.join("\n        ")}`;
  });
});

// ---------------------------------------------------------------------------------------------

const began = Date.now();
let db: Db | undefined;
try {
  announceTarget();
  // As on the public server: paid cloud speech is paused, except for a paired device.
  (env as Record<string, string | undefined>).NODE_ENV = "production";
  delete env.QUARK_ALLOW_PUBLIC_CLOUD_SPEECH;
  const service = createServiceSupabaseClient();
  for (const table of ["cartridges", "curriculum_units", "assignments", "blackballs", "family_cartridges", "content_items"]) {
    ok((await service.from(table).select("*").limit(1)).error, `The table ${table} did not answer`);
  }
  if (pairOnly) {
    must(pairToken.length >= 32 && pairToken.length <= 512, "--pair-only needs --token=<a made-up token of 32 to 512 characters>");
    const device = await makeFamily(service, "by-hand", pairToken);
    ok((await service.from("family_cartridges").insert({ family_id: device.familyId, cartridge_id: "boat", settings: FIVES_AND_SIXES })).error, "setting Boat's goods");
    console.log("Paired, with Boat on the 5s and 6s. Remove everything with: npm run wall:smoke -- --cleanup-only");
  } else {
    db = service;
    if (cleanupOnly) console.log(await savedByHand(service));
    else for (const lines of await Promise.all([catalog(service), daily(service), governance(service), teaching(service), speaking(service)])) console.log(lines);
  }
} catch (error) {
  failed += 1;
  console.log(`\nStopped: ${scrub(error instanceof Error ? error.message : error)}`);
} finally {
  if (db) console.log(await cleanup(db));
}

const seconds = Math.round((Date.now() - began) / 1_000);
console.log(failed === 0 ? `\nwall:smoke PASSED — ${passed} checks, ${seconds} s.` : `\nwall:smoke FAILED — ${failed} failed, ${passed} passed, ${seconds} s.`);
process.exit(failed === 0 ? 0 : 1);
