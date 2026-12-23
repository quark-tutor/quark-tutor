import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createPublishableSupabaseClient, createServiceSupabaseClient } from "./supabase";

const URL_ONLY = { NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnop.supabase.co" };

describe("Supabase server clients", () => {
  it("imports with no Supabase variables set, and names what is missing only when called", () => {
    expect(() => createPublishableSupabaseClient({})).toThrow(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set",
    );
    expect(() => createServiceSupabaseClient(URL_ONLY)).toThrow("SUPABASE_SECRET_KEY is not set");
    expect(() => createServiceSupabaseClient({ ...URL_ONLY, SUPABASE_SECRET_KEY: "   " })).toThrow(/not set/);
  });

  it("builds a client for each key without contacting the project", () => {
    const publishable = createPublishableSupabaseClient({
      ...URL_ONLY,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    const service = createServiceSupabaseClient({ ...URL_ONLY, SUPABASE_SECRET_KEY: "sb_secret_test" });
    expect(typeof publishable.from).toBe("function");
    expect(typeof service.from).toBe("function");
  });

  it("refuses a key in the wrong variable, without repeating the key", () => {
    const secretAsPublishable = () =>
      createPublishableSupabaseClient({ ...URL_ONLY, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_oops123" });
    expect(secretAsPublishable).toThrow(/holds a secret key/);
    expect(secretAsPublishable).not.toThrow(/oops123/);
    expect(() =>
      createServiceSupabaseClient({ ...URL_ONLY, SUPABASE_SECRET_KEY: "sb_publishable_oops123" }),
    ).toThrow(/holds a publishable key/);
  });

  it("refuses a project address that is not an https URL", () => {
    const withUrl = (url: string) => () =>
      createServiceSupabaseClient({ NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: "sb_secret_test" });
    expect(withUrl("abcdefghijklmnop")).toThrow(/is not a URL/);
    expect(withUrl("http://abcdefghijklmnop.supabase.co")).toThrow(/https/);
  });
});
