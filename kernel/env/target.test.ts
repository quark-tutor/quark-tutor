import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { announceTarget, expectedTarget, LIVE_ENV_FILE, scrubSecrets, targetProblem } from "./target";

describe("expectedTarget", () => {
  it("is live only when the live env file is loaded", () => {
    expect(expectedTarget(["--env-file=.env.live.local"])).toBe("live");
    expect(expectedTarget(["--env-file=.env.local", "--conditions=react-server"])).toBe("test");
    expect(expectedTarget([])).toBe("test");
  });
  it("sees the live env file however the flag is written", () => {
    expect(expectedTarget(["--env-file=./.env.live.local"])).toBe("live");
    expect(expectedTarget(["--env-file", ".env.live.local"])).toBe("live");
    expect(expectedTarget(["--env-file-if-exists=.env.live.local"])).toBe("live");
    expect(expectedTarget(["--env-file=.env.local.live"])).toBe("test");
  });
});

describe("targetProblem", () => {
  it("lets a script go on when the file and the script agree", () => {
    expect(targetProblem("test", "test")).toBeNull();
    expect(targetProblem("live", "live")).toBeNull();
  });
  it("refuses when QUARK_TARGET is missing or unknown", () => {
    expect(targetProblem("test", undefined)).toMatch(/not set/);
    expect(targetProblem("live", "")).toMatch(/not set/);
    expect(targetProblem("test", "prod")).toMatch(/"prod"/);
  });
  it("refuses live values in .env.local", () => {
    expect(targetProblem("test", "live")).toMatch(/\.env\.live\.local/);
  });
  it("refuses test values in the live env file", () => {
    expect(targetProblem("live", "test")).toMatch(/live script/);
  });
});

describe("announceTarget", () => {
  const announce = (execArgv: string[], env: Record<string, string | undefined>) => {
    const lines: string[] = [];
    const run = () => announceTarget({ execArgv, env, log: (line) => lines.push(line) });
    return { lines, run };
  };

  it("prints the test target and its Supabase host, then goes on", () => {
    const { lines, run } = announce(["--env-file=.env.local"], {
      QUARK_TARGET: "test",
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
    });
    expect(run()).toBe("test");
    expect(lines).toEqual(["Target: test (abcdefghijklmnop.supabase.co)"]);
  });
  it("prints LIVE in capitals for the live env file", () => {
    const { lines, run } = announce(["--env-file=.env.live.local"], {
      QUARK_TARGET: "live",
      NEXT_PUBLIC_SUPABASE_URL: "https://liveproject.supabase.co",
    });
    expect(run()).toBe("live");
    expect(lines).toEqual(["Target: LIVE (liveproject.supabase.co)"]);
  });
  it("prints the target and then refuses when the file and QUARK_TARGET disagree", () => {
    const wrongFile = announce(["--env-file=.env.local"], { QUARK_TARGET: "live" });
    expect(wrongFile.run).toThrow(/QUARK_TARGET=live/);
    expect(wrongFile.lines).toEqual(["Target: test ((no Supabase URL set))"]);

    const wrongValue = announce(["--env-file=.env.live.local"], { QUARK_TARGET: "test" });
    expect(wrongValue.run).toThrow(/live script/);
    expect(wrongValue.lines[0]).toMatch(/^Target: LIVE /);
  });
  it("refuses when QUARK_TARGET is not set", () => {
    expect(announce(["--env-file=.env.local"], {}).run).toThrow(/not set/);
    expect(announce([], {}).run).toThrow(/not set/);
  });
});

describe("scrubSecrets", () => {
  const dbUrl = "postgresql://postgres.abcdefghijkl:p%40ss%2Fw0rd-Long@db.example.test:5432/postgres";

  it("removes every secret it is given, wherever it appears", () => {
    const out = scrubSecrets("key sb_live_AAAA1111 failed; retry with sb_live_AAAA1111", "sb_live_AAAA1111");
    expect(out).toBe("key [scrubbed] failed; retry with [scrubbed]");
  });
  it("removes a connection string, and its password in both encoded and decoded form", () => {
    const out = scrubSecrets(`could not connect to ${dbUrl} (password "p@ss/w0rd-Long" or p%40ss%2Fw0rd-Long)`, dbUrl);
    expect(out).not.toContain("p@ss/w0rd-Long");
    expect(out).not.toContain("p%40ss%2Fw0rd-Long");
    expect(out).not.toContain("db.example.test");
    expect(out).toContain("[scrubbed]");
  });
  it("removes connection strings, URL passwords, secret keys and signed tokens nobody passed", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2lnbmF0dXJlLXNpZ25hdHVyZQ";
    const out = scrubSecrets(
      `db ${dbUrl} | proxy https://user:hunter2secret@proxy.example/path | key sb_secret_AbC123_xyz-9 | token ${jwt}`,
    );
    expect(out).toBe(
      "db postgresql://[scrubbed] | proxy https://user:[scrubbed]@proxy.example/path | key sb_secret_[scrubbed] | token [scrubbed]",
    );
  });
  it("leaves ordinary text, publishable keys and plain URLs alone", () => {
    const text = "Target: test (abcdefghijklmnop.supabase.co) sb_publishable_AbC123 https://quarktutor.org/wall?x=1";
    expect(scrubSecrets(text, undefined, null, "", "abc")).toBe(text);
  });
});

describe("package.json", () => {
  const scripts: Record<string, string> = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  ).scripts;

  it("lets only scripts with :live in their name read the live env file", () => {
    for (const [name, command] of Object.entries(scripts)) {
      const readsLive = command.includes(LIVE_ENV_FILE);
      expect(readsLive, name).toBe(name.includes(":live"));
    }
  });
  it("gives every :live script a test twin that differs only in the env file", () => {
    const liveNames = Object.keys(scripts).filter((name) => name.endsWith(":live"));
    expect(liveNames).toContain("storage:smoke:live");
    for (const name of liveNames) {
      const twin = scripts[name.slice(0, -":live".length)];
      expect(twin, `${name} has no test twin`).toBeDefined();
      const strip = (command: string) => command.replace(/--env-file=\S+/, "");
      expect(strip(scripts[name]), name).toBe(strip(twin));
      expect(twin, name).toContain("--env-file=.env.local ");
    }
  });
});
