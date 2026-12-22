import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL, SiteChrome } from "./site-chrome";
import styles from "./site.module.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <SiteChrome active="home">
      <section className={styles.welcomeBox} aria-labelledby="welcome-heading">
        <h1 id="welcome-heading" className={styles.welcomeHeading}>
          Welcome to Quark,
        </h1>
        <p className={styles.welcomeSubline}>the open-source tutor anyone can train.</p>
        <p className={styles.lead}>
          Quark Tutor is an open-source, zero-profit tutoring platform grounded in cognitive science
          and built to honor parents&rsquo; belief systems—published openly under the{" "}
          <a href={`${REPO_URL}/blob/main/LICENSE`} className={styles.inlineLink} target="_blank" rel="noreferrer">
            MIT License
          </a>{" "}
          for code and{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" className={styles.inlineLink} target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>{" "}
          for shared curriculum.
        </p>

        <div className={styles.actionRow}>
          <Link href="/research" className={styles.primaryLink}>
            Research &amp; Design Principles
          </Link>
          <Link href="/beliefs" className={styles.secondaryLink}>
            Beliefs &amp; Parent Authority
          </Link>
          <Link href="/wall" className={styles.secondaryLink}>
            Try the Wonder Wall preview
          </Link>
          <a href={REPO_URL} className={styles.secondaryLink} target="_blank" rel="noreferrer">
            GitHub repository
          </a>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="opportunity-heading">
        <h2 id="opportunity-heading" className={styles.h2}>
          1. The opportunity
        </h2>
        <p>
          Decades of controlled studies consistently show that one-on-one and small-group tutoring
          outperform the one-pace classroom education that 99% of American children receive—lifting
          learning by roughly{" "}
          <Link href="/research/guarded-practice-vs-ai-crutches">
            0.79 standard deviations
          </Link>{" "}
          over conventional classroom averages. Historically, that level of personal instruction has
          been priced out of reach for almost every family.
        </p>
        <p>
          For the first time, we have the opportunity to build open tutoring technology that exceeds
          standard classroom efficacy at a fraction of the marginal cost—freely available to every
          family. Achieving that takes more than wrapping a chatbot in a web page: randomized trials
          show unguarded answer-giving chatbots hurt unassisted exam performance, whereas structured,
          step-level tutoring built around human memory nearly matches human tutors. Every design
          choice behind Quark is published openly on our{" "}
          <Link href="/research">Research</Link> page, and parent governance over values and
          contested topics is spelled out on our <Link href="/beliefs">Beliefs</Link> page.
        </p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="architecture-heading">
        <h2 id="architecture-heading" className={styles.h2}>
          2. Why a small Trusted Kernel + Sandboxed Cartridges + Open Commons
        </h2>
        <p>
          Rather than a single black-box app, Quark Tutor divides the platform into three auditable
          layers so parents stay in charge and anyone can contribute lessons or Cartridges safely:
        </p>

        <div className={styles.gridThree}>
          <article className={styles.panel}>
            <p className={styles.panelMeta}>Layer 1</p>
            <h3 className={styles.panelTitle}>A small Trusted Kernel</h3>
            <p className={styles.panelBody}>
              Enforces parent authority by design: a quick family belief quiz, equal say for every
              active guardian, one-tap unilateral blackballs, 6-digit screen linking, zero engagement
              hooks, and strict child privacy (zero child names on kid screens or spoken audio).
            </p>
          </article>

          <article className={styles.panel}>
            <p className={styles.panelMeta}>Layer 2</p>
            <h3 className={styles.panelTitle}>Sandboxed Educational Cartridges</h3>
            <p className={styles.panelBody}>
              Every learning activity runs inside a locked browser sandbox (no cookies, no network
              calls, no child identity). Inside an open Cartridge, the top bar holds only a single{" "}
              <em>Back to wall</em> button—keeping working memory on the idea, not chrome.
            </p>
          </article>

          <article className={styles.panel}>
            <p className={styles.panelMeta}>Layer 3</p>
            <h3 className={styles.panelTitle}>Shared Open Commons</h3>
            <p className={styles.panelBody}>
              Lessons and Cartridges are built collaboratively from freely available, open-licensed
              knowledge—with zero scraped textbooks and zero provider Terms of Service gray areas—then
              gated privately per family before anything reaches a child.
            </p>
          </article>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="omakase-heading">
        <h2 id="omakase-heading" className={styles.h2}>
          3. The Omakase lever: choose your family&rsquo;s appetite
        </h2>
        <p>
          A family does not have to choose between &ldquo;all-in homeschool&rdquo; and &ldquo;nothing.&rdquo;
          Like ordering omakase at a sushi counter, parents tell the tutor how much they want on the
          table—and adjust it anytime:
        </p>

        <div className={styles.gridThree}>
          <article className={styles.panel}>
            <p className={styles.panelMeta}>Appetizer · ~10–15%</p>
            <h3 className={styles.panelTitle}>The Wonder Wall</h3>
            <p className={styles.panelBody}>
              Daily curiosity and exploration across five doorways—<em>Look, Wonder, Listen, World,</em>{" "}
              and <em>Story</em>. No pass/fail tests, no syllabus pressure, and variable depth
              whenever a child wants to keep pulling a thread.
            </p>
          </article>

          <article className={styles.panel}>
            <p className={styles.panelMeta}>Focused · ~25–40%</p>
            <h3 className={styles.panelTitle}>&ldquo;Wonder Wall + Salmon&rdquo;</h3>
            <p className={styles.panelBody}>
              Already happy with your school or curriculum, but want to strengthen specific skills:
              pair the Wonder Wall with chosen rigorous Subject Cartridges such as Math or Writing
              on your own schedule.
            </p>
          </article>

          <article className={styles.panel}>
            <p className={styles.panelMeta}>Full Omakase · up to ~80%</p>
            <h3 className={styles.panelTitle}>Complete Homeschool Spine</h3>
            <p className={styles.panelBody}>
              Cumulative, grade-level Subject Cartridges with worked examples, guided practice, cold
              delayed recall, and independent external standardized benchmarks—paired with the
              off-screen 20% to reach a complete education.
            </p>
          </article>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="contract-heading">
        <h2 id="contract-heading" className={styles.h2}>
          4. The honest 80% / 20% contract—and where Quark sits today
        </h2>
        <p>
          Empirical research suggests a well-guarded digital tutor can eventually carry roughly{" "}
          <strong>80%</strong> of academic instruction, while the remaining <strong>20%</strong>{" "}
          always belongs off-screen. We state clearly where the software actually sits today:
        </p>

        <div
          className={styles.splitBar}
          role="img"
          aria-label="15 percent built today, 65 percent community roadmap toward 80 percent digital ceiling, and 20 percent non-negotiable off-screen education"
        >
          <div className={styles.splitToday} />
          <div className={styles.splitGoal} />
          <div className={styles.splitOffscreen} />
        </div>
        <div className={styles.splitLegend}>
          <span className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: "#3366cc" }} />
            <strong>Today (~10–15%):</strong> Wonder Wall prototype, Boat math &amp; Kernel sandbox
          </span>
          <span className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: "#c8d8f4" }} />
            <strong>Goal (~80% ceiling):</strong> Community-built Subject &amp; Benchmark Cartridges
          </span>
          <span className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: "#eaecf0" }} />
            <strong>Always off-screen (20%):</strong> Paper, real books, hands-on labs &amp; people
          </span>
        </div>

        <div className={styles.noticeBox}>
          <p className={styles.noticeLabel}>Current status (~10–15% of the 80% goal)</p>
          <p className={styles.noticeText}>
            Today Quark Tutor is an early open-source foundation: the sandboxed Kernel bridge,
            on-device voice pipeline, Wonder Wall prototype, and early math <em>Boat</em> Cartridge.
            Using Quark for 10–15% curiosity and practice is completely welcome, and parents,
            educators, and engineers are invited to help build and audit the rest of the 80%.
          </p>
        </div>

        <p>
          Even when the 80% software spine is complete, reaching <strong>100%</strong>—a complete
          education proven on real outside standardized exams and in life—always requires the{" "}
          <strong>20% off-screen</strong>:
        </p>
        <ul className={styles.plainList}>
          <li>
            <strong>Handwriting and paper scratchwork:</strong> Working math steps with pencil on
            paper, drawing diagrams, and writing by hand without autocomplete.
          </li>
          <li>
            <strong>Real physical chapter books:</strong> Sustained, unhurried reading on paper.
          </li>
          <li>
            <strong>Hands-on kitchen-table science, art, and music:</strong> Measuring, building,
            experimenting, sketching, and playing instruments in the physical world.
          </li>
          <li>
            <strong>Human conversation, dinner-table handoffs, and community:</strong> Parents,
            siblings, teachers, and peers—which is why Quark&rsquo;s help ladder hands off to a
            person at home rather than pretending software is a child&rsquo;s friend.
          </li>
        </ul>
      </section>
    </SiteChrome>
  );
}
