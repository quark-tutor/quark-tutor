import type { Metadata } from "next";
import Link from "next/link";
import {
  CORE_DESIGN_PRINCIPLES,
  getConceptsForPrinciple,
  OPEN_QUESTIONS_QUEUE,
  RESEARCH_CONCEPTS,
} from "@/content/research/concepts";
import { REPO_URL, SiteChrome } from "../site-chrome";
import styles from "../site.module.css";

export const metadata: Metadata = {
  title: "Research & Design Principles",
  description:
    "Quark Tutor's eight evidence-grounded Core Design Principles and concise, conclusions-first cognitive science entries with primary source links.",
  alternates: { canonical: "/research" },
};

export default function ResearchIndexPage() {
  return (
    <SiteChrome active="research">
      <header>
        <h1 className={styles.h1}>Research &amp; Design Principles</h1>
        <p className={styles.lead}>
          Until better evidence proves otherwise, the eight principles below are how we believe
          children learn effectively and what the Quark Tutor community builds around. Every
          principle links directly to concise concept entries—conclusions first—with primary
          outbound links so any parent, teacher, or researcher can verify or challenge our work.
        </p>
      </header>

      <section id="principles" className={styles.section} aria-labelledby="principles-heading">
        <h2 id="principles-heading" className={styles.h2}>
          Core Design Principles (1–8)
        </h2>

        <table className={styles.wikiTable}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Principle</th>
              <th scope="col">What Quark does &amp; supporting concepts</th>
            </tr>
          </thead>
          <tbody>
            {CORE_DESIGN_PRINCIPLES.map((principle) => {
              const linkedConcepts = getConceptsForPrinciple(principle);
              return (
                <tr key={principle.number}>
                  <td className={styles.principleNum}>{principle.number}</td>
                  <td className={styles.principleTitle}>{principle.title}</td>
                  <td>
                    <div>{principle.summary}</div>
                    <div className={styles.conceptLinksInline}>
                      <span>Evidence:</span>
                      {linkedConcepts.map((concept) => (
                        <a key={concept.slug} href={`#${concept.slug}`}>
                          {concept.title}
                        </a>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className={styles.section} aria-labelledby="concepts-heading">
        <h2 id="concepts-heading" className={styles.h2}>
          Evidence Concepts (conclusions first)
        </h2>
        <p className={styles.metaLine}>
          Each entry opens with its takeaway and why it matters to Quark, followed by clickable
          peer-reviewed sources. Click any title for full caveats, mechanism details, and reference
          notes.
        </p>

        {RESEARCH_CONCEPTS.map((concept) => (
          <article key={concept.slug} id={concept.slug} className={styles.conceptEntry}>
            <div className={styles.conceptHeader}>
              <h3 className={styles.conceptTitle}>
                <Link href={`/research/${concept.slug}`}>{concept.title}</Link>
              </h3>
              <div className={styles.conceptMeta}>
                {concept.statusNote && <span className={styles.tag}>{concept.statusNote}</span>}
                <span>
                  Principles{" "}
                  {concept.principleNumbers.map((n) => `#${n}`).join(", ")}
                </span>
              </div>
            </div>

            <p className={styles.conclusionLine}>
              <strong>Conclusion:</strong> {concept.conclusion}
            </p>
            <p className={styles.whyLine}>
              <strong>Why it matters to Quark:</strong> {concept.whyItMattersToQuark}
            </p>

            <ul className={styles.plainList}>
              {concept.keyFindings.map((finding) => (
                <li key={finding.label}>
                  <strong>{finding.label}:</strong> {finding.detail}
                </li>
              ))}
            </ul>

            <div className={styles.sourceRow}>
              <div className={styles.sourceLinks}>
                <span>Primary sources:</span>
                {concept.citations.map((cite) => {
                  const firstAuthor = cite.authors.split(",")[0];
                  return (
                    <a
                      key={cite.id}
                      href={cite.url}
                      target="_blank"
                      rel="noreferrer"
                      title={`${cite.authors} (${cite.year}). ${cite.title}.`}
                    >
                      {firstAuthor} ({cite.year}) [{cite.linkLabel} ↗]
                    </a>
                  );
                })}
              </div>
              <Link href={`/research/${concept.slug}`} className={styles.detailLink}>
                Full concept page →
              </Link>
            </div>
          </article>
        ))}
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="queue-heading">
        <h2 id="queue-heading" className={styles.h2}>
          Open Questions Queue
        </h2>
        <p>
          This page is a living research index. The topics below are queued for dedicated concept
          entries as we examine the literature and test real Cartridges:
        </p>

        <table className={styles.wikiTable}>
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Question under review</th>
              <th scope="col">Why it matters to Quark</th>
            </tr>
          </thead>
          <tbody>
            {OPEN_QUESTIONS_QUEUE.map((item) => (
              <tr key={item.id}>
                <td className={styles.principleTitle}>{item.title}</td>
                <td>{item.question}</td>
                <td>{item.whyItMatters}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className={styles.metaLine}>
          Spot stronger evidence or a flaw in one of these principles? Every entry lives in{" "}
          <code>content/research/concepts.ts</code> and <code>docs/06-research-foundation.md</code>{" "}
          in our{" "}
          <a href={REPO_URL} className={styles.inlineLink} target="_blank" rel="noreferrer">
            public GitHub repository
          </a>
          .
        </p>
      </section>
    </SiteChrome>
  );
}
