import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL, SiteChrome } from "../site-chrome";
import styles from "../site.module.css";

export const metadata: Metadata = {
  title: "Beliefs & Parent Authority",
  description:
    "Why parents should never trust a tutor that hides its worldview, Quark Tutor's non-negotiable anti-brainwashing floor, and how guardians control contested topics.",
  alternates: { canonical: "/beliefs" },
};

export default function BeliefsPage() {
  return (
    <SiteChrome active="beliefs">
      <header>
        <h1 className={styles.h1}>Beliefs &amp; Parent Authority</h1>
        <p className={styles.lead}>
          Education is never value-free. History, literature, origins, ethics, and civic questions
          all involve framing choices. When a learning tool hides its worldview or quietly works
          against a family&rsquo;s convictions, trust breaks down—and no parent should trust a tutor
          with their child without knowing plainly what beliefs govern it and who holds final
          authority.
        </p>
      </header>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="why-beliefs-heading">
        <h2 id="why-beliefs-heading" className={styles.h2}>
          1. Why hidden worldviews break education
        </h2>
        <p>
          Most commercial platforms claim to be &ldquo;neutral&rdquo; while embedding an undisclosed
          editorial perspective inside every history summary, reading selection, and model prompt.
          Families from different religious, cultural, and philosophical traditions end up facing an
          unacceptable trade-off: hand their child a tool that undermines what is taught at home, or
          opt out of modern tutoring altogether.
        </p>
        <p>
          Quark Tutor takes the opposite approach: make the platform&rsquo;s core ethical floor
          completely public, inspectable in code, and strictly subordinate to parents on contested
          questions.
        </p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="floor-heading">
        <h2 id="floor-heading" className={styles.h2}>
          2. Quark&rsquo;s non-negotiable floor
        </h2>
        <div className={styles.noticeBox}>
          <p className={styles.noticeLabel}>Founding Rule #1 — Not a brainwashing engine</p>
          <p className={styles.noticeText}>
            Quark Tutor teaches children <strong>how to think</strong>, never hides that thoughtful
            people believe differently, never uses <strong>fear, shame, or contempt</strong>, and
            never teaches a child to look down on anyone.
          </p>
        </div>

        <ul className={styles.plainList}>
          <li>
            <strong>Teaches how to think, not what to chant:</strong> Lessons encourage careful
            observation, honest questions, evidence-checking, and clear reasoning.
          </li>
          <li>
            <strong>Never hides honest disagreement:</strong> Where real people across cultures,
            faiths, or scholarly traditions disagree, Quark never pretends a contested view is
            settled consensus or conceals that other perspectives exist.
          </li>
          <li>
            <strong>Zero fear, shame, or contempt:</strong> The tutor never manipulates a child
            with guilt, dread, or condescension toward people who hold different convictions.
          </li>
          <li>
            <strong>Parents remain the child&rsquo;s primary guide:</strong> Quark never positions
            software as a friend, therapist, or substitute parent; child nicknames never appear on
            kid screens or in spoken audio, and the help ladder hands off to a person at home.
          </li>
        </ul>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="authority-heading">
        <h2 id="authority-heading" className={styles.h2}>
          3. How parents hold authority over contested topics
        </h2>
        <p>
          Above that non-negotiable floor, parents—not software engineers, school bureaucrats, or
          outside donors—govern how contested topics appear in their own home:
        </p>

        <table className={styles.wikiTable}>
          <thead>
            <tr>
              <th scope="col">Safeguard</th>
              <th scope="col">How it works in Quark Tutor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={styles.principleTitle}>The Belief Quiz</td>
              <td>
                During quick parent onboarding, guardians answer straightforward questions covering
                disputed areas (origins, religion, history, civic framing, sensitive themes) instead
                of inheriting a hidden default. Every choice stays visible and editable at any time.
              </td>
            </tr>
            <tr>
              <td className={styles.principleTitle}>Timing &amp; perspective choices</td>
              <td>
                Parents choose both <em>how</em> a contested topic is framed (for example, presenting
                several views fairly, teaching through the family&rsquo;s tradition while noting
                others disagree, or omitting it) and <em>when</em> a child is ready for it
                (<code>from_age</code>).
              </td>
            </tr>
            <tr>
              <td className={styles.principleTitle}>Equal co-guardian say</td>
              <td>
                Every active guardian on a family account holds equal authority. There is no single
                &ldquo;master admin&rdquo; who can silently override the other parent&rsquo;s settings.
              </td>
            </tr>
            <tr>
              <td className={styles.principleTitle}>Unilateral one-tap blackballs</td>
              <td>
                Any guardian can blackball a topic or an individual unit with one tap, and{" "}
                <strong>only that guardian can lift it</strong>. A blackballed topic is blocked
                deterministically in code before anything reaches the child&rsquo;s queue.
              </td>
            </tr>
            <tr>
              <td className={styles.principleTitle}>Disagreements default to parent-led at home</td>
              <td>
                When two guardians disagree on how to handle a contested topic—or when no clear
                family setting exists—the tutor steps back and leaves that topic{" "}
                <strong>parent-led at home</strong> rather than choosing a side for the family.
              </td>
            </tr>
            <tr>
              <td className={styles.principleTitle}>Guardian review before anything reaches a child</td>
              <td>
                Nothing enters a child&rsquo;s screen unchecked. Every Cartridge passes code,
                sandbox, and safety review, and every curriculum unit passes the family&rsquo;s
                policy gate and a guardian&rsquo;s explicit <em>&ldquo;Looks good&rdquo;</em> tap
                before a child can open it.
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="implementation-heading">
        <h2 id="implementation-heading" className={styles.h2}>
          4. Inspect the rules and architecture in code
        </h2>
        <div className={`${styles.noticeBox} ${styles.noticeBoxNeutral}`}>
          <p className={styles.noticeLabel}>Where this sits on the build roadmap</p>
          <p className={styles.noticeText}>
            The Kernel&rsquo;s Postgres schema (<code>supabase/migrations/0001_kernel_foundation.sql</code>)
            and architecture specs already define per-family policy gating, equal co-guardian
            records, and explicit unit approvals. Interactive guardian signup, the belief quiz UI,
            and 6-digit screen linking are upcoming Phase 1 slices—everything can be audited openly
            on GitHub today.
          </p>
        </div>

        <div className={styles.actionRow}>
          <a
            href={`${REPO_URL}/blob/main/docs/03-platform-architecture.md`}
            className={styles.secondaryLink}
            target="_blank"
            rel="noreferrer"
          >
            Platform Architecture Spec
          </a>
          <a
            href={`${REPO_URL}/blob/main/docs/04-resilience-and-anti-capture.md`}
            className={styles.secondaryLink}
            target="_blank"
            rel="noreferrer"
          >
            Anti-Capture Charter
          </a>
          <Link href="/research" className={styles.secondaryLink}>
            Research &amp; Design Principles
          </Link>
          <Link href="/wall" className={styles.secondaryLink}>
            Try Wonder Wall preview
          </Link>
        </div>
      </section>
    </SiteChrome>
  );
}
