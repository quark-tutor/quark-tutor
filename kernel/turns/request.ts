import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceSupabaseClient, hasServiceSupabaseEnv } from "../db/supabase";
import { authenticateDevice, readDeviceToken, type DeviceContext } from "./persist";

// What the /api/kernel/* routes share: reading a JSON body safely, and finding out who is asking.

type Env = Readonly<Record<string, string | undefined>>;

// A Cartridge's state may be 64 KB; this leaves room for the turn around it.
export const MAX_BODY_BYTES = 200_000;

export const NO_STORE = { "Cache-Control": "no-store" } as const;

// The request's JSON body, or `undefined` when it is missing, too large or not JSON.
export async function readJsonBody(request: Request, maxBytes: number = MAX_BODY_BYTES): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) return undefined;
  let text: string;
  try {
    text = await request.text();
  } catch {
    return undefined;
  }
  if (!text || new TextEncoder().encode(text).byteLength > maxBytes) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export type Asker = {
  // The server's database client, or null on a host with no Supabase variables (the public site).
  db: SupabaseClient | null;
  // The paired device the request came from, or null.
  device: DeviceContext | null;
};

// Who is asking. A host with no database, or a request with no device token, answers without a
// single database call: that is every visitor to the public preview.
export async function askerOf(request: Request, env: Env = process.env): Promise<Asker> {
  if (!hasServiceSupabaseEnv(env)) return { db: null, device: null };
  const db = createServiceSupabaseClient(env);
  if (!readDeviceToken(request.headers)) return { db, device: null };
  return { db, device: await authenticateDevice(request.headers, db) };
}
