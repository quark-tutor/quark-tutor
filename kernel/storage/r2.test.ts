import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  amzDateOf,
  deleteR2Object,
  encodeR2Key,
  getR2Object,
  headR2Object,
  publicR2Url,
  putR2Object,
  r2ConfigFromEnv,
  r2ObjectUrl,
  R2Error,
  signR2Request,
  signSigV4,
  type R2Config,
} from "./r2";

const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

// Amazon's own published worked examples ("Signature Calculations for the Authorization Header:
// Transferring Payload in a Single Chunk", Amazon S3 API Reference). The credentials are the
// documentation's public example pair, not real keys.
const AWS_EXAMPLE = {
  accessKeyId: "AKIAIOSFODNN7EXAMPLE",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
  region: "us-east-1",
  service: "s3",
  now: new Date("2013-05-24T00:00:00Z"),
};

describe("signSigV4 against Amazon's published examples", () => {
  it("signs the GET Object example", () => {
    const signed = signSigV4({
      ...AWS_EXAMPLE,
      method: "GET",
      url: "https://examplebucket.s3.amazonaws.com/test.txt",
      payloadHash: EMPTY_SHA256,
      headers: {
        Host: "examplebucket.s3.amazonaws.com",
        Range: "bytes=0-9",
        "x-amz-content-sha256": EMPTY_SHA256,
        "x-amz-date": "20130524T000000Z",
      },
    });
    expect(signed.canonicalRequest).toBe(
      [
        "GET",
        "/test.txt",
        "",
        "host:examplebucket.s3.amazonaws.com",
        "range:bytes=0-9",
        `x-amz-content-sha256:${EMPTY_SHA256}`,
        "x-amz-date:20130524T000000Z",
        "",
        "host;range;x-amz-content-sha256;x-amz-date",
        EMPTY_SHA256,
      ].join("\n"),
    );
    expect(signed.stringToSign).toBe(
      [
        "AWS4-HMAC-SHA256",
        "20130524T000000Z",
        "20130524/us-east-1/s3/aws4_request",
        "7344ae5b7ee6c3e7e6b0fe0640412a37625d1fbfff95c48bbb2dc43964946972",
      ].join("\n"),
    );
    expect(signed.signature).toBe("f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41");
    expect(signed.authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, " +
        "SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, " +
        "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });

  it("signs the PUT Object example, with a body and a percent-encoded key", () => {
    const payloadHash = createHash("sha256").update("Welcome to Amazon S3.").digest("hex");
    expect(payloadHash).toBe("44ce7dd67c959e0d3524ffac1771dfbba87d2b6b4b4e99e42034a8b803f8b072");
    const signed = signSigV4({
      ...AWS_EXAMPLE,
      method: "put",
      url: "https://examplebucket.s3.amazonaws.com/test%24file.text",
      payloadHash,
      headers: {
        Date: "Fri, 24 May 2013 00:00:00 GMT",
        Host: "examplebucket.s3.amazonaws.com",
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": "20130524T000000Z",
        "x-amz-storage-class": "REDUCED_REDUNDANCY",
      },
    });
    expect(signed.canonicalRequest.split("\n").slice(0, 2)).toEqual(["PUT", "/test%24file.text"]);
    expect(signed.signedHeaders).toBe("date;host;x-amz-content-sha256;x-amz-date;x-amz-storage-class");
    expect(signed.stringToSign.split("\n")[3]).toBe("9e0e90d9c76de8fa5b200d8c849cd5b8dc7a3be3951ddb7f6a76b4158342019d");
    expect(signed.signature).toBe("98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd");
  });
});

// Made-up values in the shape of R2's; no real account, bucket token or key.
const CONFIG: R2Config = {
  accountId: "0123456789abcdef0123456789abcdef",
  bucket: "quark-tutor-test",
  accessKeyId: "R2ACCESSKEYIDEXAMPLE",
  secretAccessKey: "r2-secret-access-key-EXAMPLE-0000",
};
const NOW = new Date("2026-12-23T08:09:10Z");
const HELLO = new TextEncoder().encode("hello R2\n");

describe("signR2Request", () => {
  const signed = signR2Request(CONFIG, {
    method: "PUT",
    key: "__smoke/a b$.txt",
    headers: { "Content-Type": "text/plain; charset=utf-8" },
    body: HELLO,
    now: NOW,
  });

  it("addresses the object path-style on the account's R2 endpoint", () => {
    expect(signed.url).toBe(
      "https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/quark-tutor-test/__smoke/a%20b%24.txt",
    );
    expect(r2ObjectUrl(CONFIG, "wall-audio/abc.mp3")).toBe(
      "https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/quark-tutor-test/wall-audio/abc.mp3",
    );
  });

  it("builds R2's canonical request: region auto, service s3, the body's own hash", () => {
    const bodyHash = "ae3081b5b955560e554d8b4be69cc39b24672cb4726fa29f317f4e7e8921c6dd";
    expect(signed.signature.canonicalRequest).toBe(
      [
        "PUT",
        "/quark-tutor-test/__smoke/a%20b%24.txt",
        "",
        "content-type:text/plain; charset=utf-8",
        "host:0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com",
        `x-amz-content-sha256:${bodyHash}`,
        "x-amz-date:20261223T080910Z",
        "",
        "content-type;host;x-amz-content-sha256;x-amz-date",
        bodyHash,
      ].join("\n"),
    );
    expect(signed.signature.stringToSign).toBe(
      [
        "AWS4-HMAC-SHA256",
        "20261223T080910Z",
        "20261223/auto/s3/aws4_request",
        "86268772841f0d578036b9f56b8b6ebb613d9e17b8e41ebea0e3b42f6321ebab",
      ].join("\n"),
    );
  });

  it("produces the signature an independent OpenSSL HMAC chain gives for the same request", () => {
    expect(signed.signature.signature).toBe("b784e8edad12e5456b62a8be9b10cdec193fddff21af2ac72090f9e6fb5dfff2");
  });

  it("hands fetch the signed headers without host, and never the secret", () => {
    expect(signed.method).toBe("PUT");
    expect(Object.keys(signed.headers).sort()).toEqual([
      "authorization",
      "content-type",
      "x-amz-content-sha256",
      "x-amz-date",
    ]);
    expect(signed.headers.authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=R2ACCESSKEYIDEXAMPLE/20261223/auto/s3/aws4_request, " +
        "SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, " +
        "Signature=b784e8edad12e5456b62a8be9b10cdec193fddff21af2ac72090f9e6fb5dfff2",
    );
    expect(JSON.stringify(signed)).not.toContain(CONFIG.secretAccessKey);
  });

  it("signs a bodiless request with the empty-body hash, and changes with the key, clock or secret", () => {
    const get = signR2Request(CONFIG, { method: "GET", key: "__smoke/a.txt", now: NOW });
    expect(get.headers["x-amz-content-sha256"]).toBe(EMPTY_SHA256);
    expect(get.signature.signedHeaders).toBe("host;x-amz-content-sha256;x-amz-date");
    const same = signR2Request(CONFIG, { method: "GET", key: "__smoke/a.txt", now: NOW });
    expect(same.signature.signature).toBe(get.signature.signature);
    const others = [
      signR2Request(CONFIG, { method: "GET", key: "__smoke/b.txt", now: NOW }),
      signR2Request(CONFIG, { method: "GET", key: "__smoke/a.txt", now: new Date("2026-12-23T08:09:11Z") }),
      signR2Request({ ...CONFIG, secretAccessKey: "another-secret" }, { method: "GET", key: "__smoke/a.txt", now: NOW }),
      signR2Request(CONFIG, { method: "HEAD", key: "__smoke/a.txt", now: NOW }),
    ];
    for (const other of others) expect(other.signature.signature).not.toBe(get.signature.signature);
  });
});

describe("object keys and dates", () => {
  it("percent-encodes each segment once and keeps the slashes", () => {
    expect(encodeR2Key("wall-audio/0a1b2c.mp3")).toBe("wall-audio/0a1b2c.mp3");
    expect(encodeR2Key("a b/ü$+!*'()~.txt")).toBe("a%20b/%C3%BC%24%2B%21%2A%27%28%29~.txt");
  });
  it("refuses keys that could walk out of the bucket path", () => {
    for (const key of ["", "/a.txt", "a/", "a//b", "a/../b", "./a", "a/."]) {
      expect(() => encodeR2Key(key), JSON.stringify(key)).toThrow(/R2 key/);
    }
    expect(() => encodeR2Key("x".repeat(1025))).toThrow(/1024 bytes/);
  });
  it("formats the signing timestamp", () => {
    expect(amzDateOf(new Date("2013-05-24T00:00:00.000Z"))).toBe("20130524T000000Z");
    expect(amzDateOf(new Date("2026-12-23T08:09:10.987Z"))).toBe("20261223T080910Z");
  });
});

describe("configuration", () => {
  it("imports with no R2 variables set, and names what is missing only when called", () => {
    expect(() => r2ConfigFromEnv({})).toThrow(
      "R2_ACCOUNT_ID and R2_BUCKET and R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are not set",
    );
    expect(() => r2ConfigFromEnv({ R2_ACCOUNT_ID: "a", R2_BUCKET: "b", R2_ACCESS_KEY_ID: "c" })).toThrow(
      "R2_SECRET_ACCESS_KEY is not set",
    );
    expect(
      r2ConfigFromEnv({ R2_ACCOUNT_ID: " a ", R2_BUCKET: "b", R2_ACCESS_KEY_ID: "c", R2_SECRET_ACCESS_KEY: "d" }),
    ).toEqual({ accountId: "a", bucket: "b", accessKeyId: "c", secretAccessKey: "d" });
  });
  it("builds a public address only when the bucket has a public URL", () => {
    expect(publicR2Url("__smoke/a b.txt", {})).toBeNull();
    expect(publicR2Url("__smoke/a b.txt", { NEXT_PUBLIC_R2_PUBLIC_URL: "  " })).toBeNull();
    expect(publicR2Url("__smoke/a b.txt", { NEXT_PUBLIC_R2_PUBLIC_URL: "https://pub-example.r2.dev/" })).toBe(
      "https://pub-example.r2.dev/__smoke/a%20b.txt",
    );
  });
});

describe("object calls over a stand-in network", () => {
  type Call = { url: string; init: RequestInit };
  const network = (respond: (call: Call) => Response) => {
    const calls: Call[] = [];
    const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = { url: String(input), init: init ?? {} };
      calls.push(call);
      return respond(call);
    }) as typeof fetch;
    return { calls, deps: { config: CONFIG, fetch: fake, now: () => NOW } };
  };
  const headersOf = (call: Call) => call.init.headers as Record<string, string>;

  it("PUT sends the signed bytes with their content type", async () => {
    const net = network(() => new Response(null, { status: 200, headers: { etag: '"abc"' } }));
    const result = await putR2Object("__smoke/a b$.txt", "hello R2\n", { contentType: "text/plain; charset=utf-8" }, net.deps);
    expect(result).toEqual({ etag: '"abc"' });
    expect(net.calls).toHaveLength(1);
    const [call] = net.calls;
    expect(call.url).toBe(
      "https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/quark-tutor-test/__smoke/a%20b%24.txt",
    );
    expect(call.init.method).toBe("PUT");
    expect(headersOf(call)["content-type"]).toBe("text/plain; charset=utf-8");
    expect(headersOf(call).authorization).toContain(
      "Signature=b784e8edad12e5456b62a8be9b10cdec193fddff21af2ac72090f9e6fb5dfff2",
    );
    expect(Buffer.from(call.init.body as Uint8Array).toString("utf8")).toBe("hello R2\n");
  });

  it("GET returns the bytes, and null for an object that is not there", async () => {
    const found = network(
      () => new Response(HELLO, { status: 200, headers: { "content-type": "text/plain; charset=utf-8", etag: '"abc"' } }),
    );
    const object = await getR2Object("__smoke/a.txt", found.deps);
    expect(object && Buffer.from(object.body).toString("utf8")).toBe("hello R2\n");
    expect(object?.contentType).toBe("text/plain; charset=utf-8");
    expect(object?.contentLength).toBe(9);
    expect(found.calls[0].init.method).toBe("GET");
    expect(found.calls[0].init.body).toBeUndefined();
    // The stored bytes are asked for as they are, and that header stays out of the signature.
    expect(headersOf(found.calls[0])["accept-encoding"]).toBe("identity");
    expect(headersOf(found.calls[0]).authorization).toContain("SignedHeaders=host;x-amz-content-sha256;x-amz-date,");

    const missing = network(() => new Response("<Error><Code>NoSuchKey</Code></Error>", { status: 404 }));
    expect(await getR2Object("__smoke/gone.txt", missing.deps)).toBeNull();
  });

  it("HEAD returns the object's facts, and null for an object that is not there", async () => {
    const found = network(
      () => new Response(null, { status: 200, headers: { "content-type": "audio/mpeg", "content-length": "1234", etag: '"e"' } }),
    );
    expect(await headR2Object("wall-audio/a.mp3", found.deps)).toEqual({
      contentType: "audio/mpeg",
      contentLength: 1234,
      etag: '"e"',
    });
    expect(found.calls[0].init.method).toBe("HEAD");
    const missing = network(() => new Response(null, { status: 404 }));
    expect(await headR2Object("wall-audio/gone.mp3", missing.deps)).toBeNull();
  });

  it("DELETE succeeds on 204, and on an object that was never there", async () => {
    const gone = network(() => new Response(null, { status: 204 }));
    await expect(deleteR2Object("__smoke/a.txt", gone.deps)).resolves.toBeUndefined();
    expect(gone.calls[0].init.method).toBe("DELETE");
    const never = network(() => new Response(null, { status: 404 }));
    await expect(deleteR2Object("__smoke/never.txt", never.deps)).resolves.toBeUndefined();
  });

  it("reports a refusal by its status and R2's own code, with no credential in the message", async () => {
    const refused = network(
      () =>
        new Response(
          "<?xml version=\"1.0\"?><Error><Code>SignatureDoesNotMatch</Code><Message>The request signature we calculated does not match.</Message></Error>",
          { status: 403 },
        ),
    );
    const error = await putR2Object("__smoke/a.txt", HELLO, { contentType: "text/plain" }, refused.deps).catch((e) => e);
    expect(error).toBeInstanceOf(R2Error);
    expect(error.status).toBe(403);
    expect(error.code).toBe("SignatureDoesNotMatch");
    expect(error.message).toBe(
      "R2 PUT __smoke/a.txt failed: HTTP 403 SignatureDoesNotMatch (The request signature we calculated does not match.)",
    );
    expect(error.message).not.toContain(CONFIG.secretAccessKey);
    expect(error.message).not.toContain(CONFIG.accessKeyId);

    const down = network(() => new Response(null, { status: 500 }));
    await expect(headR2Object("__smoke/a.txt", down.deps)).rejects.toThrow("R2 HEAD __smoke/a.txt failed: HTTP 500");
    await expect(getR2Object("__smoke/a.txt", down.deps)).rejects.toThrow("R2 GET __smoke/a.txt failed: HTTP 500");
    await expect(deleteR2Object("__smoke/a.txt", down.deps)).rejects.toThrow("R2 DELETE __smoke/a.txt failed: HTTP 500");
  });
});
