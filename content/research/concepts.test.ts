import { describe, expect, it } from "vitest";
import {
  CORE_DESIGN_PRINCIPLES,
  getConceptBySlug,
  getConceptsForPrinciple,
  OPEN_QUESTIONS_QUEUE,
  RESEARCH_CONCEPTS,
} from "./concepts";

describe("Living /research principles & conclusions-first concept registry", () => {
  it("defines 8 sequential core design principles linked to valid concept entries", () => {
    expect(CORE_DESIGN_PRINCIPLES).toHaveLength(8);
    CORE_DESIGN_PRINCIPLES.forEach((principle, idx) => {
      expect(principle.number).toBe(idx + 1);
      expect(principle.title.trim().length).toBeGreaterThan(5);
      expect(principle.summary.trim().length).toBeGreaterThan(20);
      expect(principle.conceptSlugs.length).toBeGreaterThan(0);

      const resolved = getConceptsForPrinciple(principle);
      expect(resolved).toHaveLength(principle.conceptSlugs.length);
    });
  });

  it("enforces conclusions-first structure, unique slugs, and verified outbound HTTPS links on every concept", () => {
    expect(RESEARCH_CONCEPTS).toHaveLength(8);

    const seenSlugs = new Set<string>();
    const principleNumbers = new Set(CORE_DESIGN_PRINCIPLES.map((p) => p.number));

    for (const concept of RESEARCH_CONCEPTS) {
      expect(concept.slug).toMatch(/^[a-z0-9-]+$/);
      expect(seenSlugs.has(concept.slug)).toBe(false);
      seenSlugs.add(concept.slug);
      expect(getConceptBySlug(concept.slug)).toBe(concept);

      expect(concept.conclusion.trim().length).toBeGreaterThan(25);
      expect(concept.whyItMattersToQuark.trim().length).toBeGreaterThan(25);
      expect(concept.mechanism.trim().length).toBeGreaterThan(40);
      expect(concept.principleNumbers.length).toBeGreaterThan(0);
      for (const n of concept.principleNumbers) {
        expect(principleNumbers.has(n)).toBe(true);
      }

      expect(concept.keyFindings.length).toBeGreaterThanOrEqual(2);
      expect(concept.caveatsAndLimits.length).toBeGreaterThanOrEqual(2);
      expect(concept.citations.length).toBeGreaterThanOrEqual(2);

      const citationIds = new Set(concept.citations.map((c) => c.id));
      expect(citationIds.size).toBe(concept.citations.length);

      for (const cite of concept.citations) {
        expect(cite.url).toMatch(/^https:\/\//);
        expect(cite.linkLabel.trim().length).toBeGreaterThan(0);
      }

      for (const finding of concept.keyFindings) {
        expect(finding.citationIds.length).toBeGreaterThan(0);
        for (const id of finding.citationIds) {
          expect(citationIds.has(id)).toBe(true);
        }
      }
    }
  });

  it("maintains an active Open Questions Queue", () => {
    expect(OPEN_QUESTIONS_QUEUE.length).toBeGreaterThanOrEqual(3);
    const seenIds = new Set<string>();
    for (const q of OPEN_QUESTIONS_QUEUE) {
      expect(seenIds.has(q.id)).toBe(false);
      seenIds.add(q.id);
      expect(q.title.trim().length).toBeGreaterThan(5);
      expect(q.question.trim().length).toBeGreaterThan(20);
      expect(q.whyItMatters.trim().length).toBeGreaterThan(15);
    }
  });
});
