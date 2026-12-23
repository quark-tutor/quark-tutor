import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-side Supabase clients for Quark Tutor's own project (never Quark v1's).
//
// Nothing here runs at import time: a host with no Supabase variables (the public site on Vercel)
// can import this file freely, and each factory names what is missing only when it is called.
//
//   createPublishableSupabaseClient()  the publishable key. With nobody signed in it reaches no
//                                      table; signed in, only the rows Row-Level Security shows.
//   createServiceSupabaseClient()      the secret key. It bypasses Row-Level Security, so it is
//                                      for trusted server code only and never reaches a browser.

type Env = Readonly<Record<string, string | undefined>>;

// A server holds no browser session: nothing is stored and nothing is refreshed in the background.
const SERVER_AUTH = { persistSession: false, autoRefreshToken: false } as const;

function readEnv(env: Env, names: readonly string[]): string[] {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not set (see .env.example).`);
  }
  return names.map((name) => (env[name] ?? "").trim());
}

function projectUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a URL (expected https://<project-ref>.supabase.co).");
  }
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be an https:// address.");
  }
  return url.origin;
}

export function createPublishableSupabaseClient(env: Env = process.env): SupabaseClient {
  const [url, key] = readEnv(env, ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]);
  if (key.startsWith("sb_secret_")) {
    throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Put the publishable key (sb_publishable_...) there.");
  }
  return createClient(projectUrl(url), key, { auth: SERVER_AUTH });
}

// Whether this host holds what createServiceSupabaseClient() needs. The public site holds neither
// variable, so its routes ask this first and carry on with no database instead of throwing.
export function hasServiceSupabaseEnv(env: Env = process.env): boolean {
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL?.trim() && env.SUPABASE_SECRET_KEY?.trim());
}

export function createServiceSupabaseClient(env: Env = process.env): SupabaseClient {
  const [url, key] = readEnv(env, ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"]);
  if (key.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY holds a publishable key. Put the secret key (sb_secret_...) there.");
  }
  return createClient(projectUrl(url), key, { auth: SERVER_AUTH });
}
