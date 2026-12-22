import { describe, expect, it } from "vitest";
import { RESEARCH_CONCEPTS } from "@/content/research/concepts";
import nextConfig from "@/next.config";
import { metadata as beliefsMetadata } from "./beliefs/page";
import { metadata as layoutMetadata } from "./layout";
import { metadata as homeMetadata } from "./page";
import { generateMetadata as conceptMetadata } from "./research/[slug]/page";
import { metadata as researchMetadata } from "./research/page";
import robots from "./robots";
import sitemap from "./sitemap";
import { metadata as wallMetadata } from "./wall/page";

const ORIGIN = "https://quarktutor.org";

describe("Canonical quarktutor.org metadata", () => {
  it("sets the bare apex as the site's origin with OpenGraph defaults", () => {
    expect(String(layoutMetadata.metadataBase)).toBe(`${ORIGIN}/`);
    expect(layoutMetadata.openGraph).toEqual({ siteName: "Quark Tutor", type: "website" });
    // A canonical path in the layout would be inherited by every page that forgot its own.
    expect(layoutMetadata.alternates).toBeUndefined();
  });

  it("gives every public page its own canonical path", async () => {
    expect(homeMetadata.alternates?.canonical).toBe("/");
    expect(researchMetadata.alternates?.canonical).toBe("/research");
    expect(beliefsMetadata.alternates?.canonical).toBe("/beliefs");
    expect(wallMetadata.alternates?.canonical).toBe("/wall");
    for (const { slug } of RESEARCH_CONCEPTS) {
      const metadata = await conceptMetadata({ params: Promise.resolve({ slug }) });
      expect(metadata.alternates?.canonical).toBe(`/research/${slug}`);
    }
  });

  it("gives an unknown research address no canonical path", async () => {
    const metadata = await conceptMetadata({ params: Promise.resolve({ slug: "no-such-concept" }) });
    expect(metadata.alternates).toBeUndefined();
  });
});

describe("robots.txt and sitemap.xml", () => {
  it("allows public pages, disallows /api/, and points at the canonical sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: `${ORIGIN}/sitemap.xml`,
    });
  });

  it("lists every public page and every research concept once, on the canonical origin", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(new Set(urls).size).toBe(urls.length);
    expect([...urls].sort()).toEqual(
      [
        `${ORIGIN}/`,
        `${ORIGIN}/research`,
        `${ORIGIN}/beliefs`,
        `${ORIGIN}/wall`,
        ...RESEARCH_CONCEPTS.map((concept) => `${ORIGIN}/research/${concept.slug}`),
      ].sort(),
    );
  });
});

describe("Duplicate-index prevention on *.vercel.app", () => {
  it("sends noindex only when the host is a vercel.app address", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const noindex = rules.filter((rule) => rule.headers.some((h) => h.key.toLowerCase() === "x-robots-tag"));
    expect(noindex).toHaveLength(1);
    const [rule] = noindex;
    expect(rule.source).toBe("/:path*");
    expect(rule.headers).toEqual([{ key: "X-Robots-Tag", value: "noindex" }]);
    expect(rule.has).toHaveLength(1);
    const condition = rule.has![0];
    expect(condition.type).toBe("host");

    // Next.js anchors a `has` value at both ends before matching it.
    const matches = (host: string) => new RegExp(`^${condition.value}$`).test(host);
    expect(matches("quark-tutor.vercel.app")).toBe(true);
    expect(matches("quark-tutor-git-phase-1-kernel-example.vercel.app")).toBe(true);
    for (const host of ["quarktutor.org", "www.quarktutor.org", "localhost", "vercel.app.example.org", "notvercel.app"]) {
      expect(matches(host)).toBe(false);
    }
  });
});
