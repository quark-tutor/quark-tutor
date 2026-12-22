import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CORE_DESIGN_PRINCIPLES,
  getConceptBySlug,
  RESEARCH_CONCEPTS,
} from "@/content/research/concepts";
import { SiteChrome } from "../../site-chrome";
import styles from "../../site.module.css";

type ConceptPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return RESEARCH_CONCEPTS.map((concept) => ({ slug: concept.slug }));
}

export async function generateMetadata({ params }: ConceptPageProps): Promise<Metadata> {
  const { slug } = await params;
  const concept = getConceptBySlug(slug);
  if (!concept) {
    return { title: "Concept Not Found" };
  }
  return {
    title: `${concept.title} — Research`,
    description: concept.conclusion,
    alternates: { canonical: `/research/${concept.slug}` },
  };
}

export default async function ResearchConceptPage({ params }: ConceptPageProps) {
  const { slug } = await params;
  const concept = getConceptBySlug(slug);
  if (!concept) {
    notFound();
  }

  const index = RESEARCH_CONCEPTS.findIndex((c) => c.slug === concept.slug);
  const prevConcept = index > 0 ? RESEARCH_CONCEPTS[index - 1] : null;
  const nextConcept = index < RESEARCH_CONCEPTS.length - 1 ? RESEARCH_CONCEPTS[index + 1] : null;
  const citationMap = new Map(concept.citations.map((c) => [c.id, c]));
  const relatedPrinciples = CORE_DESIGN_PRINCIPLES.filter((p) =>
    concept.principleNumbers.includes(p.number),
  );

  return (
    <SiteChrome active="research">
      <p className={styles.breadcrumb}>
        <Link href="/research">← Research &amp; Design Principles</Link>
      </p>

      <header>
        <h1 className={styles.h1}>{concept.title}</h1>
        <p className={styles.metaLine}>
          Updated {concept.dateUpdated}
          {concept.statusNote ? ` · ${concept.statusNote}` : ""}
        </p>

        <div className={styles.noticeBox}>
          <p className={styles.conclusionLine}>
            <strong>Conclusion:</strong> {concept.conclusion}
          </p>
          <p className={styles.noticeText}>
            <strong>Why it matters to Quark:</strong> {concept.whyItMattersToQuark}
          </p>
          <div className={styles.conceptLinksInline}>
            <span>Core Design Principles:</span>
            {relatedPrinciples.map((p) => (
              <Link key={p.number} href="/research#principles">
                #{p.number} {p.title}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="mechanism-heading">
        <h2 id="mechanism-heading" className={styles.h2}>
          How the mechanism works
        </h2>
        <p>{concept.mechanism}</p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="findings-heading">
        <h2 id="findings-heading" className={styles.h2}>
          Key peer-reviewed findings
        </h2>
        <ul className={styles.plainList}>
          {concept.keyFindings.map((finding) => (
            <li key={finding.label}>
              <strong>{finding.label}:</strong> {finding.detail}{" "}
              {finding.citationIds.map((id) => {
                const cite = citationMap.get(id);
                if (!cite) return null;
                const firstAuthor = cite.authors.split(",")[0];
                return (
                  <span key={id}>
                    {" "}
                    <a href={cite.url} target="_blank" rel="noreferrer">
                      [{firstAuthor} {cite.year} ↗]
                    </a>
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="caveats-heading">
        <h2 id="caveats-heading" className={styles.h2}>
          Caveats, limits &amp; competing views
        </h2>
        <ul className={styles.plainList}>
          {concept.caveatsAndLimits.map((caveat) => (
            <li key={caveat}>{caveat}</li>
          ))}
        </ul>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="sources-heading">
        <h2 id="sources-heading" className={styles.h2}>
          Primary sources ({concept.citations.length})
        </h2>
        <ol className={styles.citationsList}>
          {concept.citations.map((cite) => (
            <li key={cite.id} className={styles.citationItem}>
              <strong>
                {cite.authors} ({cite.year}).
              </strong>{" "}
              <a href={cite.url} target="_blank" rel="noreferrer">
                {cite.title} [{cite.linkLabel} ↗]
              </a>
              . <span className={styles.citationVenue}>{cite.venue}.</span>
              <p className={styles.citationFinding}>{cite.finding}</p>
            </li>
          ))}
        </ol>
      </section>

      <nav className={styles.pager} aria-label="Adjacent research concepts">
        <div>
          {prevConcept ? (
            <Link href={`/research/${prevConcept.slug}`}>← {prevConcept.title}</Link>
          ) : (
            <Link href="/research">← All principles &amp; concepts</Link>
          )}
        </div>
        <div>
          {nextConcept ? (
            <Link href={`/research/${nextConcept.slug}`}>{nextConcept.title} →</Link>
          ) : (
            <Link href="/research">Back to Research index →</Link>
          )}
        </div>
      </nav>
    </SiteChrome>
  );
}
