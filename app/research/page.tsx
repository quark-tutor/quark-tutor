import type { Metadata } from "next";
import Link from "next/link";
import { OPEN_QUESTIONS_QUEUE, RESEARCH_AUDITS } from "@/content/research/audits";
import { REPO_URL, SiteChrome } from "../site-chrome";
import styles from "../site.module.css";

export const metadata: Metadata = {
  title: "Living Research Audits",
  description:
    "Peer-reviewed audits of Quark Tutor's educational assumptions—cognitive mechanisms, effect sizes, pros and cons, competing biases, and how the evidence shapes our design.",
};

export default function ResearchIndexPage() {
  return (
    <SiteChrome active="research">
      <section aria-labelledby="research-heading">
        <p className={styles.eyebrow}>Living Research Framework</p>
        <h1 id="research-heading" className={styles.h1}>
          Auditing our own educational assumptions in public.
        </h1>
        <p className={styles.lead}>
          Most tutoring websites declare themselves &ldquo;research-backed&rdquo; without showing the
          studies, the limits, or the places where a popular idea breaks down. Here we examine Quark
          Tutor&rsquo;s core assumptions one by one against peer-reviewed cognitive science—pros,
          cons, competing biases, and design changes included.
        </p>
        <p className={styles.metaLine}>
          Every audit follows the same five-part template: <strong>The Claim / Question</strong> ·{" "}
          <strong>Cognitive Mechanism</strong> · <strong>Peer-Reviewed Evidence</strong> ·{" "}
          <strong>Pros, Cons &amp; Competing Biases</strong> · <strong>How This Shapes Quark</strong>.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="published-audits-heading">
        <h2 id="published-audits-heading" className={styles.h2}>
          Completed foundational audits ({RESEARCH_AUDITS.length})
        </h2>

        {RESEARCH_AUDITS.map((audit) => {
          const isRefinement = audit.statusLabel.toLowerCase().includes("refine");
          return (
            <article key={audit.slug} className={styles.auditCard}>
              <div className={styles.auditCardTop}>
                <span className={styles.auditNumber}>Audit {audit.number}</span>
                <span
                  className={`${styles.statusBadge} ${isRefinement ? styles.statusBadgeRefined : ""}`}
                >
                  {audit.statusLabel}
                </span>
                <span className={styles.auditDate}>Audited {audit.dateAudited}</span>
              </div>

              <h3 className={styles.auditTitle}>
                <Link href={`/research/${audit.slug}`}>{audit.title}</Link>
              </h3>

              <p className={styles.cardBody}>{audit.summary}</p>

              <div className={styles.auditVerdict}>
                <strong>Bottom line:</strong> {audit.verdictOneLine}
              </div>

              <Link href={`/research/${audit.slug}`} className={styles.readAuditLink}>
                Read full Audit {audit.number} ({audit.citations.length} peer-reviewed citations) →
              </Link>
            </article>
          );
        })}
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="queue-heading">
        <h2 id="queue-heading" className={styles.h2}>
          Open Questions Queue (next to audit)
        </h2>
        <p>
          This page is a working notebook, not finished dogma. We started with two foundational
          audits to establish the framework; below are the next claims queued for full literature
          review as the community grows:
        </p>

        {OPEN_QUESTIONS_QUEUE.map((item) => (
          <article key={item.id} className={styles.queueItem}>
            <h3 className={styles.h3}>{item.title}</h3>
            <p className={styles.cardBody}>{item.claimUnderReview}</p>
            <p className={styles.queueWhy}>
              <strong>Why it matters for Quark:</strong> {item.whyItMatters}
            </p>
          </article>
        ))}
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="contribute-audit-heading">
        <h2 id="contribute-audit-heading" className={styles.h2}>
          Challenge a claim or help write Audit #{RESEARCH_AUDITS.length + 1}
        </h2>
        <p>
          Spot a stronger meta-analysis, a replication failure, or a flaw in our reasoning? Every
          audit lives in plain TypeScript and Markdown inside the public repository (
          <code>content/research/audits.ts</code> and <code>docs/06-research-foundation.md</code>) so
          researchers, teachers, and parents can open a pull request or critique directly.
        </p>
        <div className={styles.actionRow}>
          <a href={REPO_URL} className={styles.secondaryLink} target="_blank" rel="noreferrer">
            View research source on GitHub
          </a>
          <Link href="/wall" className={styles.secondaryLink}>
            Try the Wonder Wall preview
          </Link>
        </div>
      </section>
    </SiteChrome>
  );
}
