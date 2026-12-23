// Which project a script is about to touch, and a refusal when the env file and the script disagree.
//
// A script run with --env-file=.env.live.local is a live script; any other is a test script.
// Each env file carries QUARK_TARGET=test or QUARK_TARGET=live, so live values pasted into
// .env.local (or test values into .env.live.local) stop here instead of reaching the wrong
// project. Neither file ever holds Quark v1's values (see .env.example).
export const LIVE_ENV_FILE = ".env.live.local";

export type Target = "test" | "live";

type Env = Readonly<Record<string, string | undefined>>;

// The file name an `--env-file` flag points at, whether written `--env-file=x`, `--env-file=./x`
// or as two arguments (`--env-file x`).
function envFileName(arg: string): string {
  const value = arg.startsWith("--env-file") && arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : arg;
  return value.split(/[\\/]/).pop() ?? value;
}

export function expectedTarget(execArgv: readonly string[]): Target {
  return execArgv.some((arg) => envFileName(arg) === LIVE_ENV_FILE) ? "live" : "test";
}

// null when the script may go on; otherwise the plain-words reason it must not.
export function targetProblem(expected: Target, declared: string | undefined): string | null {
  if (declared !== "test" && declared !== "live") {
    return `QUARK_TARGET is ${declared ? `"${declared}"` : "not set"}; set it to test or live in the env file (see .env.example).`;
  }
  if (declared !== expected) {
    return expected === "live"
      ? `This is a live script but QUARK_TARGET in ${LIVE_ENV_FILE} says ${declared}.`
      : "This script reads .env.local, which says QUARK_TARGET=live. Live values belong in .env.live.local; use the :live script.";
  }
  return null;
}

export interface TargetSource {
  execArgv?: readonly string[];
  env?: Env;
  log?: (line: string) => void;
}

// Print the target first, in words a person can check against the ask, then refuse on a mismatch.
export function announceTarget(source: TargetSource = {}): Target {
  const env = source.env ?? process.env;
  const log = source.log ?? console.log;
  const expected = expectedTarget(source.execArgv ?? process.execArgv);
  let host = "(no Supabase URL set)";
  try {
    host = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    // the script's own check names the missing URL
  }
  log(`Target: ${expected === "live" ? "LIVE" : "test"} (${host})`);
  const problem = targetProblem(expected, env.QUARK_TARGET);
  if (problem) throw new Error(problem);
  return expected;
}

const SCRUBBED = "[scrubbed]";
// A value shorter than this is too likely to be an ordinary word to blank out wherever it appears.
const SHORTEST_SECRET = 6;

function passwordOf(value: string): string | null {
  const match = /^[a-z][a-z0-9+.-]*:\/\/[^/@\s]*?:([^@/\s]+)@/i.exec(value);
  return match ? match[1] : null;
}

// Remove secrets from text bound for a terminal, a log or a report. Pass every secret the script
// holds; connection strings, URL passwords, Supabase secret keys and signed tokens are removed by
// their shape as well, so a secret nobody passed is still caught.
export function scrubSecrets(text: string, ...secrets: Array<string | null | undefined>): string {
  const literal = new Set<string>();
  const add = (value: string | null) => {
    if (!value || value.length < SHORTEST_SECRET) return;
    literal.add(value);
    try {
      literal.add(decodeURIComponent(value));
    } catch {
      // not percent-encoded
    }
    literal.add(encodeURIComponent(value));
  };
  for (const secret of secrets) {
    const value = secret?.trim();
    if (!value) continue;
    add(value);
    add(passwordOf(value));
  }

  let out = text;
  for (const value of [...literal].sort((a, b) => b.length - a.length)) {
    out = out.split(value).join(SCRUBBED);
  }
  return out
    .replace(/\b(postgres(?:ql)?:\/\/)[^\s"'<>]+/gi, `$1${SCRUBBED}`)
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/[^\s/:@"'<>]+):[^\s/@"'<>]+@/gi, `$1:${SCRUBBED}@`)
    .replace(/\bsb_secret_[A-Za-z0-9_-]+/g, `sb_secret_${SCRUBBED}`)
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, SCRUBBED);
}
