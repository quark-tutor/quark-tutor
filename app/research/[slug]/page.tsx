import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuditBySlug, RESEARCH_AUDITS } from "@/content/research/audits";
import { SiteChrome } from "../../site-chrome";
import styles from "../../site.module.css";

type AuditPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return RESEARCH_AUDITS.map((audit) => ({ slug: audit.slug }));
}

export async function generateMetadata({ params }: AuditPageProps): Promise<Metadata> {
  const { slug } = await params;
  const audit = getAuditBySlug(slug);
  if (!audit) {
    return { title: "Audit Not Found" };
  }
  return {
    title: `Audit ${audit.number}: ${audit.shortTitle}`,
    description: audit.summary,
  };
}

export default async function ResearchAuditPage({ params }: AuditPageProps) {
  const { slug } = await params;
  const audit = getAuditBySlug(slug);
  if (!audit) {
    notFound();
  }

  const index = RESEARCH_AUDITS.findIndex((a) => a.slug === audit.slug);
  const prevAudit = index > 0 ? RESEARCH_AUDITS[index - 1] : null;
  const nextAudit = index < RESEARCH_AUDITS.length - 1 ? RESEARCH_AUDITS[index + 1] : null;
  const isRefinement = audit.statusLabel.toLowerCase().includes("refine");
  const citationMap = new Map(audit.citations.map((c) => [c.id, c]));

  return (
    <SiteChrome active="research">
      <p className={styles.breadcrumb}>
        <Link href="/research">← All research audits</Link>
      </p>

      <header>
        <div className={styles.auditCardTop}>
          <span className={styles.auditNumber}>Research Audit {audit.number}</span>
          <span
            className={`${styles.statusBadge} ${isRefinement ? styles.statusBadgeRefined : ""}`}
          >
            {audit.statusLabel}
          </span>
          <span className={styles.auditDate}>Audited {audit.dateAudited}</span>
        </div>

        <h1 className={styles.h1}>{audit.title}</h1>
        <p className={styles.lead}>{audit.summary}</p>

        <div className={`${styles.callout} ${isRefinement ? styles.calloutCaution : ""}`}>
          <p className={styles.calloutLabel}>Audit verdict</p>
          <p className={styles.calloutText}>{audit.verdictOneLine}</p>
        </div>
      </header>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="claim-heading">
        <h2 id="claim-heading" className={styles.h2}>
          1. The Claim &amp; Question
        </h2>
        <p>
          <strong>{audit.claim.question}</strong>
        </p>
        {audit.claim.context.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="mechanism-heading">
        <h2 id="mechanism-heading" className={styles.h2}>
          2. How the Cognitive Mechanism Works
        </h2>
        <p>{audit.mechanism.intro}</p>
        <div className={styles.pillarList}>
          {audit.mechanism.pillars.map((pillar) => (
            <article key={pillar.name} className={styles.pillar}>
              <h3 className={styles.h3}>{pillar.name}</h3>
              <p className={styles.pillarSummary}>{pillar.summary}</p>
              <p className={styles.cardBody}>{pillar.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="evidence-heading">
        <h2 id="evidence-heading" className={styles.h2}>
          3. What Peer-Reviewed Evidence Shows
        </h2>
        <p>{audit.evidence.intro}</p>
        <div className={styles.evidenceList}>
          {audit.evidence.findings.map((finding) => (
            <article key={finding.label} className={styles.evidenceItem}>
              <h3 className={styles.h3}>{finding.label}</h3>
              <p className={styles.cardBody}>{finding.detail}</p>
              <div className={styles.evidenceCitations}>
                Sources:{" "}
                {finding.citationIds.map((id) => {
                  const cite = citationMap.get(id);
                  if (!cite) return null;
                  const shortAuthor = cite.authors.split(",")[0];
                  return (
                    <a key={id} href={`#ref-${id}`}>
                      {shortAuthor} ({cite.year})
                    </a>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="tradeoffs-heading">
        <h2 id="tradeoffs-heading" className={styles.h2}>
          4. Pros, Cons &amp; Competing Biases
        </h2>
        <div className={styles.tradeoffGrid}>
          <div className={styles.tradeoffBox}>
            <h3 className={styles.h3}>What holds up</h3>
            <ul>
              {audit.tradeoffs.pros.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className={styles.tradeoffBox}>
            <h3 className={styles.h3}>Cons &amp; real limits</h3>
            <ul>
              {audit.tradeoffs.consAndLimits.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className={styles.tradeoffBox}>
            <h3 className={styles.h3}>Competing biases</h3>
            <ul>
              {audit.tradeoffs.competingBiases.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="design-heading">
        <h2 id="design-heading" className={styles.h2}>
          5. How This Shapes (or Changes) Quark&rsquo;s Design
        </h2>
        <div className={`${styles.callout} ${isRefinement ? styles.calloutCaution : ""}`}>
          <p className={styles.calloutLabel}>Design consequence</p>
          <p className={styles.calloutText}>{audit.designImpact.verdict}</p>
        </div>

        <div className={styles.pillarList}>
          {audit.designImpact.changes.map((change) => (
            <article key={change.title} className={styles.pillar}>
              <h3 className={styles.h3}>{change.title}</h3>
              <p className={styles.cardBody}>{change.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="citations-heading">
        <h2 id="citations-heading" className={styles.h2}>
          Peer-Reviewed References ({audit.citations.length})
        </h2>
        <ol className={styles.citationsList}>
          {audit.citations.map((cite) => (
            <li key={cite.id} id={`ref-${cite.id}`} className={styles.citationItem}>
              <strong>
                {cite.authors} ({cite.year}).
              </strong>{" "}
              {cite.title}. <span className={styles.citationVenue}>{cite.venue}.</span>
              <p className={styles.citationNote}>{cite.effectOrFinding}</p>
            </li>
          ))}
        </ol>
      </section>

      <nav className={styles.auditPager} aria-label="Adjacent research audits">
        <div>
          {prevAudit ? (
            <Link href={`/research/${prevAudit.slug}`}>
              ← Audit {prevAudit.number}: {prevAudit.shortTitle}
            </Link>
          ) : (
            <Link href="/research">← Back to all research audits</Link>
          )}
        </div>
        <div>
          {nextAudit ? (
            <Link href={`/research/${nextAudit.slug}`}>
              Audit {nextAudit.number}: {nextAudit.shortTitle} →
            </Link>
          ) : (
            <Link href="/research">Back to Open Questions Queue →</Link>
          )}
        </div>
      </nav>
    </SiteChrome>
  );
}
