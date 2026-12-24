import "server-only";
import { createHash, createHmac } from "node:crypto";

// Cloudflare R2 object storage for cached tutor audio and approved images, spoken to through R2's
// S3-compatible API with a small, dependency-free AWS Signature Version 4 signer (node:crypto and
// the built-in fetch; no AWS SDK). Path-style addressing:
//   https://<account id>.r2.cloudflarestorage.com/<bucket>/<key>
//
// Nothing here runs at import time: a host with no R2 variables (the public site on Vercel) can
// import this file freely, and each call names what is missing only when it is made.

type Env = Readonly<Record<string, string | undefined>>;

const ALGORITHM = "AWS4-HMAC-SHA256";
const R2_REGION = "auto";
const R2_SERVICE = "s3";
const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export interface R2Config {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

const R2_NAMES = ["R2_ACCOUNT_ID", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;

// Whether this host has a bucket to speak to. The public site has none.
export function hasR2Env(env: Env = process.env): boolean {
  return R2_NAMES.every((name) => Boolean(env[name]?.trim()));
}

export function r2ConfigFromEnv(env: Env = process.env): R2Config {
  const missing = R2_NAMES.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not set (see .env.example).`);
  }
  const value = (name: (typeof R2_NAMES)[number]) => (env[name] ?? "").trim();
  return {
    accountId: value("R2_ACCOUNT_ID"),
    bucket: value("R2_BUCKET"),
    accessKeyId: value("R2_ACCESS_KEY_ID"),
    secretAccessKey: value("R2_SECRET_ACCESS_KEY"),
  };
}

function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: string | Uint8Array, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

// RFC 3986: everything but A-Z a-z 0-9 - . _ ~ is percent-encoded (encodeURIComponent leaves ! * ' ( ) alone).
function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!*'()]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
}

// An object key as a URL path: each segment encoded once, the slashes between them kept.
export function encodeR2Key(key: string): string {
  if (!key || key.startsWith("/") || key.endsWith("/")) {
    throw new Error("An R2 key must be a non-empty path with no leading or trailing slash.");
  }
  const segments = key.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new Error("An R2 key must not contain empty, '.' or '..' path segments.");
  }
  if (Buffer.byteLength(key, "utf8") > 1024) {
    throw new Error("An R2 key must be at most 1024 bytes.");
  }
  return segments.map(encodeRfc3986).join("/");
}

export interface SigV4Request {
  method: string;
  url: string | URL;
  // Every header to sign, `host` included. Names are case-insensitive.
  headers: Readonly<Record<string, string>>;
  // Lowercase hex SHA-256 of the request body (of the empty string when there is none).
  payloadHash: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  service: string;
  now: Date;
}

export interface SigV4Signature {
  amzDate: string;
  credentialScope: string;
  signedHeaders: string;
  canonicalRequest: string;
  stringToSign: string;
  signature: string;
  authorization: string;
}

// `20130524T000000Z` from a Date.
export function amzDateOf(now: Date): string {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

// AWS Signature Version 4 for one request (the single-chunk, header-authorized form S3 and R2 use).
// The URL's path must already be percent-encoded exactly as it will be sent: S3 signs it as is.
export function signSigV4(request: SigV4Request): SigV4Signature {
  const url = new URL(request.url);
  const amzDate = amzDateOf(request.now);
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${request.region}/${request.service}/aws4_request`;

  const headers = Object.entries(request.headers)
    .map(([name, value]) => [name.toLowerCase(), value.trim().replace(/\s+/g, " ")] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const canonicalHeaders = headers.map(([name, value]) => `${name}:${value}\n`).join("");
  const signedHeaders = headers.map(([name]) => name).join(";");

  const canonicalQuery = [...url.searchParams.entries()]
    .map(([name, value]) => [encodeRfc3986(name), encodeRfc3986(value)] as const)
    .sort(([an, av], [bn, bv]) => (an < bn ? -1 : an > bn ? 1 : av < bv ? -1 : av > bv ? 1 : 0))
    .map(([name, value]) => `${name}=${value}`)
    .join("&");

  const canonicalRequest = [
    request.method.toUpperCase(),
    url.pathname,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    request.payloadHash,
  ].join("\n");

  const stringToSign = [ALGORITHM, amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");

  const dateKey = hmac(`AWS4${request.secretAccessKey}`, dateStamp);
  const regionKey = hmac(dateKey, request.region);
  const serviceKey = hmac(regionKey, request.service);
  const signingKey = hmac(serviceKey, "aws4_request");
  const signature = hmac(signingKey, stringToSign).toString("hex");

  return {
    amzDate,
    credentialScope,
    signedHeaders,
    canonicalRequest,
    stringToSign,
    signature,
    authorization: `${ALGORITHM} Credential=${request.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export function r2ObjectUrl(config: Pick<R2Config, "accountId" | "bucket">, key: string): string {
  return `https://${config.accountId}.r2.cloudflarestorage.com/${encodeRfc3986(config.bucket)}/${encodeR2Key(key)}`;
}

export interface SignedR2Request {
  url: string;
  method: string;
  // Ready for fetch: everything that was signed except `host`, which fetch sets from the URL.
  headers: Record<string, string>;
  signature: SigV4Signature;
}

export function signR2Request(
  config: R2Config,
  request: { method: string; key: string; headers?: Readonly<Record<string, string>>; body?: Uint8Array; now?: Date },
): SignedR2Request {
  const url = r2ObjectUrl(config, request.key);
  const now = request.now ?? new Date();
  const payloadHash = request.body ? sha256Hex(request.body) : EMPTY_SHA256;
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(request.headers ?? {})) headers[name.toLowerCase()] = value;
  headers["x-amz-content-sha256"] = payloadHash;
  headers["x-amz-date"] = amzDateOf(now);

  const signature = signSigV4({
    method: request.method,
    url,
    headers: { ...headers, host: new URL(url).host },
    payloadHash,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: R2_REGION,
    service: R2_SERVICE,
    now,
  });
  return { url, method: request.method.toUpperCase(), headers: { ...headers, authorization: signature.authorization }, signature };
}

// What a call may be handed in place of the real environment, network and clock (tests use all three).
export interface R2Deps {
  config?: R2Config;
  fetch?: typeof fetch;
  now?: () => Date;
}

export class R2Error extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(action: string, key: string, status: number, code: string | null, detail: string | null) {
    super(`R2 ${action} ${key} failed: HTTP ${status}${code ? ` ${code}` : ""}${detail ? ` (${detail})` : ""}`);
    this.name = "R2Error";
    this.status = status;
    this.code = code;
  }
}

async function send(
  method: "PUT" | "GET" | "HEAD" | "DELETE",
  key: string,
  deps: R2Deps,
  options: { headers?: Record<string, string>; body?: Uint8Array } = {},
): Promise<Response> {
  const config = deps.config ?? r2ConfigFromEnv();
  const signed = signR2Request(config, { method, key, headers: options.headers, body: options.body, now: deps.now?.() });
  const doFetch = deps.fetch ?? fetch;
  return doFetch(signed.url, {
    method,
    // Ask for the bytes exactly as stored. Left to its default, fetch offers gzip, and R2 then
    // answered HEAD for a text object with no Content-Length (seen 22 December 2026); with
    // identity it sends the stored length. Sent unsigned, because a proxy may rewrite this header.
    headers: { ...signed.headers, "accept-encoding": "identity" },
    body: options.body ? Buffer.from(options.body) : undefined,
    cache: "no-store",
  });
}

// R2 answers an error with a small XML body; its <Code> and <Message> never carry a credential.
async function failure(action: string, key: string, response: Response): Promise<R2Error> {
  let code: string | null = null;
  let detail: string | null = null;
  try {
    const text = await response.text();
    code = /<Code>([^<]{1,80})<\/Code>/.exec(text)?.[1] ?? null;
    detail = /<Message>([^<]{1,200})<\/Message>/.exec(text)?.[1] ?? null;
  } catch {
    // HEAD has no body
  }
  return new R2Error(action, key, response.status, code, detail);
}

export interface R2ObjectInfo {
  contentType: string | null;
  contentLength: number | null;
  etag: string | null;
}

function infoOf(response: Response): R2ObjectInfo {
  const length = response.headers.get("content-length");
  return {
    contentType: response.headers.get("content-type"),
    contentLength: length === null ? null : Number(length),
    etag: response.headers.get("etag"),
  };
}

export async function putR2Object(
  key: string,
  body: Uint8Array | string,
  options: { contentType: string; cacheControl?: string },
  deps: R2Deps = {},
): Promise<{ etag: string | null }> {
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body;
  const headers: Record<string, string> = { "content-type": options.contentType };
  if (options.cacheControl) headers["cache-control"] = options.cacheControl;
  const response = await send("PUT", key, deps, { headers, body: bytes });
  if (!response.ok) throw await failure("PUT", key, response);
  return { etag: response.headers.get("etag") };
}

// null when the object does not exist.
export async function getR2Object(key: string, deps: R2Deps = {}): Promise<(R2ObjectInfo & { body: Uint8Array }) | null> {
  const response = await send("GET", key, deps);
  if (response.status === 404) return null;
  if (!response.ok) throw await failure("GET", key, response);
  const body = new Uint8Array(await response.arrayBuffer());
  return { ...infoOf(response), contentLength: body.byteLength, body };
}

// null when the object does not exist.
export async function headR2Object(key: string, deps: R2Deps = {}): Promise<R2ObjectInfo | null> {
  const response = await send("HEAD", key, deps);
  if (response.status === 404) return null;
  if (!response.ok) throw await failure("HEAD", key, response);
  return infoOf(response);
}

// Succeeds whether or not the object existed (S3 semantics).
export async function deleteR2Object(key: string, deps: R2Deps = {}): Promise<void> {
  const response = await send("DELETE", key, deps);
  if (!response.ok && response.status !== 404) throw await failure("DELETE", key, response);
}

// The object's address on the bucket's public URL, or null when the bucket has none configured.
export function publicR2Url(key: string, env: Env = process.env): string | null {
  const base = env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (!base) return null;
  return `${base}/${encodeR2Key(key)}`;
}
