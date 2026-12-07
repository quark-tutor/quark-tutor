import { describe, expect, it } from "vitest";
import { getAuditBySlug, OPEN_QUESTIONS_QUEUE, RESEARCH_AUDITS } from "./audits";

describe("Living /research audit registry integrity", () => {
  it("keeps sequential numbering, unique slugs, complete five-part templates, and valid citations", () => {
    expect(RESEARCH_AUDITS.length).toBeGreaterThanOrEqual(2);

    const seenSlugs = new Set<string>();
    RESEARCH_AUDITS.forEach((audit, index) => {
      expect(audit.number).toBe(index + 1);
      expect(audit.slug).toMatch(/^[a-z0-9-]+$/);
      expect(seenSlugs.has(audit.slug)).toBe(false);
      seenSlugs.add(audit.slug);
      expect(getAuditBySlug(audit.slug)).toBe(audit);

      expect(audit.claim.question.trim().length).toBeGreaterThan(20);
      expect(audit.claim.context.length).toBeGreaterThan(0);
      expect(audit.mechanism.pillars.length).toBeGreaterThanOrEqual(3);
      expect(audit.evidence.findings.length).toBeGreaterThanOrEqual(3);
      expect(audit.tradeoffs.pros.length).toBeGreaterThan(0);
      expect(audit.tradeoffs.consAndLimits.length).toBeGreaterThan(0);
      expect(audit.tradeoffs.competingBiases.length).toBeGreaterThan(0);
      expect(audit.designImpact.verdict.trim().length).toBeGreaterThan(20);
      expect(audit.designImpact.changes.length).toBeGreaterThan(0);
      expect(audit.citations.length).toBeGreaterThanOrEqual(5);

      const citationIds = new Set(audit.citations.map((c) => c.id));
      expect(citationIds.size).toBe(audit.citations.length);
      for (const finding of audit.evidence.findings) {
        expect(finding.citationIds.length).toBeGreaterThan(0);
        for (const id of finding.citationIds) {
          expect(citationIds.has(id)).toBe(true);
        }
      }
    });
  });

  it("exposes an active Open Questions Queue for upcoming audits", () => {
    expect(OPEN_QUESTIONS_QUEUE.length).toBeGreaterThanOrEqual(3);
    const seenIds = new Set<string>();
    for (const q of OPEN_QUESTIONS_QUEUE) {
      expect(seenIds.has(q.id)).toBe(false);
      seenIds.add(q.id);
      expect(q.title.trim().length).toBeGreaterThan(5);
      expect(q.claimUnderReview.trim().length).toBeGreaterThan(20);
      expect(q.whyItMatters.trim().length).toBeGreaterThan(15);
    }
  });
});
