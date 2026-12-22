import type { MetadataRoute } from "next";
import { RESEARCH_CONCEPTS } from "@/content/research/concepts";
import { SITE_URL } from "./site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/research",
    ...RESEARCH_CONCEPTS.map((concept) => `/research/${concept.slug}`),
    "/beliefs",
    "/wall",
  ];
  return paths.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
