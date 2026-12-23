// `npm run storage:smoke` — proves Quark Tutor's own storage end to end and leaves it as it found it:
//   1. Postgres through the secret key: the 22 tables answer, multi-domain rows save, and the
//      skill-key trigger refuses a rigorous unit with no skill.
//   2. Grants and Row-Level Security through the publishable key: a bare key reaches nothing, a
//      signed-in visitor with no family reads no family's rows, and no client can write.
//   3. Cloudflare R2: one small object goes up, comes back byte for byte, and is deleted.
//
// It prints `Target: test (<host>)` or `Target: LIVE (<host>)` first and refuses to go on when the
// env file and QUARK_TARGET disagree. The 22 tables are read before anything is written, so a
// database that is not Quark Tutor's stops the run with nothing changed. Every row, sign-in user
// and object it makes is named `zz-storage-smoke-…` / `__smoke/…` and removed at the end, pass or fail.

import { randomBytes, randomUUID } from "node:crypto";

const { announceTarget, scrubSecrets } = await import("../kernel/env/target.ts");
const { createPublishableSupabaseClient, createServiceSupabaseClient } = await import("../kernel/db/supabase.ts");
const { deleteR2Object, getR2Object, headR2Object, publicR2Url, putR2Object, r2ConfigFromEnv } = await import(
  "../kernel/storage/r2.ts"
);

const env = process.env;
const publicHost = (() => {
  try {
    return new URL(env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").hostname;
  } catch {
    return undefined;
  }
})();
const smokePassword = `Zz9!${randomBytes(24).toString("base64url")}`;
const scrub = (text: unknown) =>
  scrubSecrets(
    String(text),
    env.SUPABASE_SECRET_KEY,
    env.SUPABASE_DB_URL,
    env.R2_SECRET_ACCESS_KEY,
    env.R2_ACCESS_KEY_ID,
    env.R2_ACCOUNT_ID,
    publicHost,
    smokePassword,
  );

const PER_FAMILY_TABLES = [
  "families", "guardians", "children", "devices", "values_profiles", "values_settings",
  "blackballs", "family_cartridges", "assignments", "cartridge_states", "sessions",
  "learning_events", "skill_states", "review_queue", "audit_log",
];
const SHARED_TABLES = [
  "values_points", "values_packs", "skills", "cartridges", "content_items", "curriculum_units", "spend_ledger",
];
const ALL_TABLES = [...PER_FAMILY_TABLES, ...SHARED_TABLES];

const PREFIX = "zz-storage-smoke-";
const run = randomUUID();
const ids = {
  skill: `${PREFIX}${run}-skill`,
  explore: `${PREFIX}${run}-explore`,
  course: `${PREFIX}${run}-course`,
  clientCartridge: `${PREFIX}${run}-client`,
  family: `${PREFIX}${run}`,
  clientFamily: `${PREFIX}${run}-client`,
  email: `${PREFIX}${run}@quarktutor.org`,
  object: `__smoke/${run}.txt`,
};

let passed = 0;
let failed = 0;

class CheckFailed extends Error {}

function section(title: string) {
  console.log(`\n${title}`);
}

// One check proves one thing. It returns the words that were seen, or throws with what went wrong.
async function check(name: string, body: () => Promise<string | void>) {
  try {
    const seen = await body();
    passed += 1;
    console.log(`  PASS  ${name}${seen ? `  [${scrub(seen)}]` : ""}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  ${name}  [${scrub(error instanceof Error ? error.message : error)}]`);
    throw new CheckFailed(name);
  }
}

function must(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

type ApiError = { code?: string; message?: string } | null;
const describeError = (error: ApiError) => `${error?.code ?? "no code"}: ${error?.message ?? "no message"}`;

// A refusal for lack of privilege: Postgres 42501 (no grant, or a row-level security check failed).
function mustBeRefused(error: ApiError, what: string): string {
  must(error, `${what} was allowed`);
  must(error.code === "42501", `${what} failed, but not as a permission refusal — ${describeError(error)}`);
  return describeError(error);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------------------------

let service: ReturnType<typeof createServiceSupabaseClient> | undefined;
let userId: string | undefined;
let wroteRows = false;
let wroteObject = false;
let reachedR2 = false;

try {
  announceTarget();
  const r2Config = r2ConfigFromEnv();
  console.log(`R2 bucket: ${r2Config.bucket}`);
  service = createServiceSupabaseClient();
  const bare = createPublishableSupabaseClient();
  const signedIn = createPublishableSupabaseClient();
  const db = service;

  // -------------------------------------------------------------------------------------------
  section("1. Postgres schema and triggers (secret key)");

  await check("all 22 tables answer, read before anything is written", async () => {
    const problems: string[] = [];
    for (const table of ALL_TABLES) {
      const { error } = await db.from(table).select("*").limit(1);
      if (error) problems.push(`${table} — ${describeError(error)}`);
    }
    must(problems.length === 0, `not reachable: ${problems.join("; ")}`);
    return `${ALL_TABLES.length} of ${ALL_TABLES.length}`;
  });

  await check("the settled columns exist", async () => {
    const columns: Array<[string, string]> = [
      ["skills", "key,domains"],
      ["cartridges", "id,kind,domains,skill_keys"],
      ["curriculum_units", "id,skill_keys,domains,subject_tags"],
      ["children", "id,omakase_tier"],
      ["learning_events", "id,mode"],
      ["skill_states", "skill_key,place"],
    ];
    for (const [table, select] of columns) {
      const { error } = await db.from(table).select(select).limit(1);
      must(!error, `${table} (${select}) — ${describeError(error)}`);
    }
    return columns.map(([table, select]) => `${table}: ${select}`).join(" | ");
  });

  wroteRows = true;

  await check("a skill saves with two domains", async () => {
    const { data, error } = await db
      .from("skills")
      .insert({ key: ids.skill, domains: ["math", "engineering"], title: "Storage smoke skill" })
      .select("key,domains")
      .single();
    must(!error, describeError(error));
    must(JSON.stringify(data.domains) === '["math","engineering"]', `domains came back as ${JSON.stringify(data.domains)}`);
    return `domains ${JSON.stringify(data.domains)}`;
  });

  await check("an exploration Cartridge saves with no skill", async () => {
    const { data, error } = await db
      .from("cartridges")
      .insert({ id: ids.explore, version: "0.0.0", title: "Storage smoke (exploration)", summary: "Temporary smoke row." })
      .select("kind,status,skill_keys")
      .single();
    must(!error, describeError(error));
    must(data.kind === "exploration" && data.status === "dev_only" && data.skill_keys.length === 0, JSON.stringify(data));
    return `kind ${data.kind}, status ${data.status}, skill_keys ${JSON.stringify(data.skill_keys)}`;
  });

  await check("an exploration unit saves with three domains, two subject tags and no skill", async () => {
    const { data, error } = await db
      .from("curriculum_units")
      .insert({
        cartridge_id: ids.explore,
        skill_keys: [],
        domains: ["history", "geography", "engineering"],
        subject_tags: ["ancient-rome", "aqueducts"],
        reading_band: "reads_alone",
        payload: { smoke: true },
      })
      .select("domains,subject_tags,skill_keys")
      .single();
    must(!error, describeError(error));
    must(data.domains.length === 3 && data.subject_tags.length === 2 && data.skill_keys.length === 0, JSON.stringify(data));
    const found = await db
      .from("curriculum_units")
      .select("id")
      .eq("cartridge_id", ids.explore)
      .contains("domains", ["geography"])
      .contains("subject_tags", ["aqueducts"]);
    must(!found.error, describeError(found.error));
    must(found.data.length === 1, `a search by one domain and one tag found ${found.data.length} units, not 1`);
    return `domains ${JSON.stringify(data.domains)}, subject_tags ${JSON.stringify(data.subject_tags)}; found by "geography" + "aqueducts"`;
  });

  await check("a course Cartridge saves once it names a skill", async () => {
    const { data, error } = await db
      .from("cartridges")
      .insert({
        id: ids.course,
        version: "0.0.0",
        title: "Storage smoke (course)",
        summary: "Temporary smoke row.",
        kind: "course",
        domains: ["math", "engineering"],
        skill_keys: [ids.skill],
      })
      .select("kind,skill_keys")
      .single();
    must(!error, describeError(error));
    return `kind ${data.kind}, ${data.skill_keys.length} skill`;
  });

  await check("a course unit with no skill is refused by enforce_curriculum_unit_skill_keys()", async () => {
    const { error } = await db
      .from("curriculum_units")
      .insert({ cartridge_id: ids.course, skill_keys: [], reading_band: "reads_alone", payload: { smoke: true } });
    must(error, "the insert was allowed");
    must(
      error.code === "23514" && String(error.message).includes("enforce_curriculum_unit_skill_keys"),
      `refused, but not by the trigger — ${describeError(error)}`,
    );
    return describeError(error);
  });

  await check("the same course unit saves with a multi-domain skill", async () => {
    const { data, error } = await db
      .from("curriculum_units")
      .insert({
        cartridge_id: ids.course,
        skill_keys: [ids.skill],
        domains: ["math", "engineering"],
        reading_band: "reads_alone",
        payload: { smoke: true },
      })
      .select("skill_keys,domains")
      .single();
    must(!error, describeError(error));
    return `skill_keys 1, domains ${JSON.stringify(data.domains)}`;
  });

  await check("a family row saves, for the next section to try to read", async () => {
    const { data, error } = await db.from("families").insert({ name: ids.family }).select("id").single();
    must(!error, describeError(error));
    must(data.id, "no id came back");
  });

  // -------------------------------------------------------------------------------------------
  section("2. Grants and Row-Level Security (publishable key)");

  await check("nobody signed in: reading families is refused", async () => {
    const { data, error } = await bare.from("families").select("id");
    must(error, `the read was allowed and returned ${data?.length ?? 0} rows`);
    return mustBeRefused(error, "the read");
  });

  await check("nobody signed in: reading the catalog is refused", async () => {
    const seen: string[] = [];
    for (const table of ["skills", "cartridges", "curriculum_units"]) {
      const { error } = await bare.from(table).select("*").limit(1);
      seen.push(`${table} ${mustBeRefused(error, `reading ${table}`)}`);
    }
    return seen.join(" | ");
  });

  const clientInserts: Array<[string, Record<string, unknown>]> = [
    ["cartridges", { id: ids.clientCartridge, version: "0.0.0", title: "Client write", summary: "Must never save." }],
    ["curriculum_units", { cartridge_id: ids.explore, reading_band: "reads_alone", payload: { smoke: true } }],
    ["families", { name: ids.clientFamily }],
  ];

  await check("nobody signed in: inserts into cartridges, curriculum_units and families are refused", async () => {
    const seen: string[] = [];
    for (const [table, row] of clientInserts) {
      const { error } = await bare.from(table).insert(row);
      seen.push(`${table} ${mustBeRefused(error, `the insert into ${table}`)}`);
    }
    return seen.join(" | ");
  });

  await check("a month partition cannot be read around its parent", async () => {
    const now = new Date();
    const partition = `learning_events_${now.getUTCFullYear()}_${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const seen: string[] = [];
    for (const [who, client] of [["publishable key", bare], ["secret key", db]] as const) {
      const { data, error } = await client.from(partition).select("id").limit(1);
      must(error, `${partition} was readable with the ${who} (${data?.length ?? 0} rows)`);
      must(
        error.code === "42501" || error.code === "PGRST205",
        `${partition} with the ${who} failed, but not as a refusal — ${describeError(error)}`,
      );
      seen.push(`${who}: ${error.code}`);
    }
    return `${partition} — ${seen.join(", ")}`;
  });

  // Created through the admin API as already confirmed, which per Supabase's documentation sends
  // no email; the address is made up and the user is deleted in cleanup.
  await check("a throwaway visitor is created already confirmed, and signs in", async () => {
    const created = await db.auth.admin.createUser({ email: ids.email, password: smokePassword, email_confirm: true });
    must(!created.error, `creating the user — ${created.error?.message}`);
    userId = created.data.user?.id;
    must(userId, "no user id came back");
    const session = await signedIn.auth.signInWithPassword({ email: ids.email, password: smokePassword });
    must(!session.error, `signing in — ${session.error?.message}`);
    must(session.data.session, "no session came back");
  });

  await check("signed in with no family: families reads 0 rows without error, while a family row exists", async () => {
    const mine = await signedIn.from("families").select("id");
    must(!mine.error, describeError(mine.error));
    must(mine.data.length === 0, `the visitor can see ${mine.data.length} family rows`);
    const all = await db.from("families").select("id").eq("name", ids.family);
    must(!all.error, describeError(all.error));
    must(all.data.length === 1, `the secret key sees ${all.data.length} smoke family rows, not 1`);
    return "visitor 0 rows, secret key 1 row";
  });

  await check("signed in: the catalog shows every skill but hides an unapproved Cartridge and its units", async () => {
    const skill = await signedIn.from("skills").select("key").eq("key", ids.skill);
    must(!skill.error, describeError(skill.error));
    must(skill.data.length === 1, `the smoke skill showed ${skill.data.length} times, not once`);
    const cartridge = await signedIn.from("cartridges").select("id").in("id", [ids.explore, ids.course]);
    must(!cartridge.error, describeError(cartridge.error));
    must(cartridge.data.length === 0, `${cartridge.data.length} dev_only Cartridges were visible`);
    const units = await signedIn.from("curriculum_units").select("id").in("cartridge_id", [ids.explore, ids.course]);
    must(!units.error, describeError(units.error));
    must(units.data.length === 0, `${units.data.length} unapproved units were visible`);
    return "skill 1 row, dev_only Cartridges 0 rows, unapproved units 0 rows";
  });

  await check("signed in: inserts into cartridges, curriculum_units and families are refused", async () => {
    const seen: string[] = [];
    for (const [table, row] of clientInserts) {
      const { error } = await signedIn.from(table).insert(row);
      seen.push(`${table} ${mustBeRefused(error, `the insert into ${table}`)}`);
    }
    return seen.join(" | ");
  });

  await check("nothing a client tried to write was saved", async () => {
    const cartridge = await db.from("cartridges").select("id").eq("id", ids.clientCartridge);
    const family = await db.from("families").select("id").eq("name", ids.clientFamily);
    const units = await db.from("curriculum_units").select("id").eq("cartridge_id", ids.explore);
    must(!cartridge.error && !family.error && !units.error, "the secret key could not read back");
    must(cartridge.data.length === 0, "a client's Cartridge was saved");
    must(family.data.length === 0, "a client's family was saved");
    must(units.data.length === 1, `the exploration Cartridge has ${units.data.length} units, not the 1 the server wrote`);
    return "0 Cartridges, 0 families, 0 extra units";
  });

  // -------------------------------------------------------------------------------------------
  section("3. Cloudflare R2 (S3 API, Signature Version 4)");

  const contentType = "text/plain; charset=utf-8";
  const bytes = new TextEncoder().encode(`Quark Tutor storage smoke ${run} — Hawaiʻi ✓\n`);
  const same = (other: Uint8Array) => Buffer.compare(Buffer.from(bytes), Buffer.from(other)) === 0;

  reachedR2 = true;
  wroteObject = true;

  await check(`upload ${ids.object.replace(run, "<uuid>")}`, async () => {
    await putR2Object(ids.object, bytes, { contentType });
    const info = await headR2Object(ids.object);
    must(info, "HEAD says the object is not there");
    must(info.contentType === contentType, `Content-Type came back as ${info.contentType}`);
    must(info.contentLength === bytes.byteLength, `Content-Length ${info.contentLength}, not ${bytes.byteLength}`);
    return `${bytes.byteLength} bytes, Content-Type ${info.contentType}`;
  });

  await check("read it back with the signed GET, byte for byte", async () => {
    const object = await getR2Object(ids.object);
    must(object, "GET says the object is not there");
    must(same(object.body), `${object.body.byteLength} bytes came back and they differ`);
    return `${object.body.byteLength} bytes identical`;
  });

  const publicUrl = publicR2Url(ids.object);
  if (publicUrl) {
    await check("read it back from the bucket's public URL, byte for byte", async () => {
      let last = "";
      for (let attempt = 1; attempt <= 6; attempt += 1) {
        const response = await fetch(publicUrl, { cache: "no-store" });
        if (response.ok) {
          const body = new Uint8Array(await response.arrayBuffer());
          must(same(body), `${body.byteLength} bytes came back and they differ`);
          return `HTTP ${response.status}, ${body.byteLength} bytes identical, try ${attempt}`;
        }
        last = `HTTP ${response.status}`;
        await sleep(1500);
      }
      throw new Error(`the public URL answered ${last} six times`);
    });
  } else {
    console.log("  SKIP  public URL read (NEXT_PUBLIC_R2_PUBLIC_URL is not set)");
  }

  await check("delete it, then HEAD and GET both answer 404", async () => {
    await deleteR2Object(ids.object);
    must((await headR2Object(ids.object)) === null, "HEAD still finds the object");
    must((await getR2Object(ids.object)) === null, "GET still finds the object");
    wroteObject = false;
    return "HEAD 404, GET 404";
  });
} catch (error) {
  if (!(error instanceof CheckFailed)) {
    failed += 1;
    console.log(`\nStopped: ${scrub(error instanceof Error ? error.message : error)}`);
  }
} finally {
  // Cleanup runs pass or fail. It removes this run's rows and anything an earlier, interrupted
  // run left behind under the same prefix, then counts what is left.
  if (service && (wroteRows || userId || wroteObject)) {
    section("Cleanup");
    const db = service;
    try {
      await check("nothing is left behind", async () => {
        if (wroteObject) await deleteR2Object(ids.object);
        // Every smoke sign-in user goes: this run's, and any an interrupted run left.
        const smokeUsers = async () => {
          const users = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
          must(!users.error, `listing users — ${users.error?.message}`);
          return users.data.users.filter((user) => user.email?.startsWith(PREFIX));
        };
        for (const user of await smokeUsers()) {
          const removed = await db.auth.admin.deleteUser(user.id);
          must(!removed.error, `deleting a smoke sign-in user — ${removed.error?.message}`);
        }
        const smokeCartridges = await db.from("cartridges").select("id").like("id", `${PREFIX}%`);
        must(!smokeCartridges.error, describeError(smokeCartridges.error));
        const cartridgeIds = smokeCartridges.data.map((row) => row.id);
        const deletes = [
          cartridgeIds.length ? db.from("curriculum_units").delete().in("cartridge_id", cartridgeIds) : null,
          db.from("cartridges").delete().like("id", `${PREFIX}%`),
          db.from("skills").delete().like("key", `${PREFIX}%`),
          db.from("families").delete().like("name", `${PREFIX}%`),
        ];
        for (const pending of deletes) {
          if (!pending) continue;
          const { error } = await pending;
          must(!error, `deleting smoke rows — ${describeError(error)}`);
        }

        const left: string[] = [];
        const counts: Array<[string, string, string]> = [
          ["cartridges", "id", "Cartridges"],
          ["skills", "key", "skills"],
          ["families", "name", "families"],
        ];
        for (const [table, column, label] of counts) {
          const { data, error } = await db.from(table).select(column).like(column, `${PREFIX}%`);
          must(!error, describeError(error));
          if (data.length > 0) left.push(`${data.length} ${label}`);
        }
        const units = await db.from("curriculum_units").select("id").like("cartridge_id", `${PREFIX}%`);
        must(!units.error, describeError(units.error));
        if (units.data.length > 0) left.push(`${units.data.length} units`);
        const usersLeft = (await smokeUsers()).length;
        if (usersLeft > 0) left.push(`${usersLeft} sign-in users`);
        if (reachedR2 && (await headR2Object(ids.object)) !== null) left.push("1 object");
        must(left.length === 0, `left behind: ${left.join(", ")}`);
        return "0 smoke rows, 0 smoke sign-in users, 0 smoke objects";
      });
    } catch (error) {
      if (!(error instanceof CheckFailed)) {
        failed += 1;
        console.log(`  FAIL  cleanup  [${scrub(error instanceof Error ? error.message : error)}]`);
      }
    }
  }
}

console.log(
  failed === 0
    ? `\nstorage:smoke PASSED — ${passed} of ${passed} checks.`
    : `\nstorage:smoke FAILED — ${failed} failed, ${passed} passed.`,
);
process.exit(failed === 0 ? 0 : 1);
