import Link from "next/link";
import { REPO_URL, SiteChrome } from "./site-chrome";
import styles from "./site.module.css";

export default function HomePage() {
  return (
    <SiteChrome active="home">
      <section aria-labelledby="mission-heading">
        <p className={styles.eyebrow}>Open · Zero-Profit · Built for Parents</p>
        <h1 id="mission-heading" className={styles.h1}>
          A calm, open-source tutor that works for parents—and has nothing to sell.
        </h1>
        <p className={styles.lead}>
          Quark Tutor is an open community project (MIT code, CC BY 4.0 shared curriculum) building a
          distraction-free home tutor grounded in cognitive science rather than subscription funnels,
          countdown timers, or dopamine game loops.
        </p>

        <div className={styles.actionRow}>
          <Link href="/research" className={styles.primaryLink}>
            Read the research audits
          </Link>
          <Link href="/wall" className={styles.secondaryLink}>
            Try the Wonder Wall preview
          </Link>
          <a href={REPO_URL} className={styles.secondaryLink} target="_blank" rel="noreferrer">
            Inspect the code on GitHub
          </a>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="problem-heading">
        <h2 id="problem-heading" className={styles.h2}>
          1. The problem we are trying to solve
        </h2>
        <p>
          If we are asking parents, teachers, and builders to form a community around a project, we
          ought to state the problem plainly instead of hiding it behind marketing slogans:
        </p>
        <ul className={styles.plainList}>
          <li>
            <strong>One-pace classrooms do not fit real children.</strong> When twenty-five kids
            move at one average speed, half the room waits around bored while the other half quietly
            falls behind on foundations they will need next year.
          </li>
          <li>
            <strong>Modern screens train shallow attention, not useful intelligence.</strong>{" "}
            Algorithmic feeds and short-form video reward fast skimming and passive dopamine hits,
            crowding out the sustained focus and deep background knowledge real comprehension depends
            on.
          </li>
          <li>
            <strong>Commercial ed-tech optimizes for recurring revenue, not durable learning.</strong>{" "}
            Streaks, confetti badges, loot boxes, and easy self-graded dashboards keep subscriptions
            renewing even when children cannot transfer what they tapped on screen to a blank sheet
            of paper.
          </li>
          <li>
            <strong>One-on-one tutoring works—and almost nobody can afford it.</strong> Decades of
            research show individual human tutoring lifts learning dramatically (effect size{" "}
            <em>d ≈ 0.79</em> over classroom averages), yet hiring a skilled private tutor costs
            thousands of dollars a year per child.
          </li>
        </ul>
        <p>
          Unguarded chatbots do not solve this either: randomized trials show that handing a student
          an answer-giving chatbot boosts practice scores while{" "}
          <Link href="/research/demonstrate-hint-test">
            cutting unassisted exam performance by 17%
          </Link>
          . Software only helps if it is built around how human memory actually works—and kept
          strictly accountable to parents.
        </p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="architecture-heading">
        <h2 id="architecture-heading" className={styles.h2}>
          2. Why a small Trusted Kernel + Sandboxed Cartridges + Open Commons
        </h2>
        <p>
          Rather than one giant black-box app trying to control everything, Quark Tutor splits the
          problem into three clean pieces anyone can inspect in code:
        </p>

        <div className={styles.cardGrid}>
          <article className={styles.card}>
            <p className={styles.cardMeta}>Layer 1</p>
            <h3 className={styles.cardTitle}>A small Trusted Kernel</h3>
            <p className={styles.cardBody}>
              Enforces parent authority by design: a quick family belief quiz, equal say for every
              active guardian, one-tap unilateral blackballs, 6-digit screen linking, zero engagement
              hooks, and strict child privacy (zero child names on kid screens or spoken audio).
            </p>
          </article>

          <article className={styles.card}>
            <p className={styles.cardMeta}>Layer 2</p>
            <h3 className={styles.cardTitle}>Sandboxed Educational Cartridges</h3>
            <p className={styles.cardBody}>
              Every learning activity runs inside a locked browser sandbox (no cookies, no network
              calls, no child identity). Inside an open Cartridge, the top bar holds a single{" "}
              <em>Back to wall</em> button—keeping working memory focused on the idea, not chrome.
            </p>
          </article>

          <article className={styles.card}>
            <p className={styles.cardMeta}>Layer 3</p>
            <h3 className={styles.cardTitle}>Shared Open Commons</h3>
            <p className={styles.cardBody}>
              Lessons and Cartridges are built collaboratively from freely available, open-licensed
              knowledge—with zero scraped textbooks and zero provider Terms of Service gray areas—then
              gated privately per family before anything reaches a child.
            </p>
          </article>
        </div>

        <p>
          Because Quark Tutor is structured as an open zero-profit public good (MIT code and CC BY
          4.0 curriculum), there is no equity to buy out, no investor pushing engagement hooks, and no
          paywall waiting after a free trial.
        </p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="omakase-heading">
        <h2 id="omakase-heading" className={styles.h2}>
          3. The Omakase lever: choose your family&rsquo;s appetite
        </h2>
        <p>
          Think of a good tutor less like a rigid school bell and more like sitting at a sushi
          counter and telling the chef how hungry you are. Some families want a full multi-course
          homeschool spine; others already love their school or curriculum and just want fifteen
          minutes of curiosity—or curiosity plus math. Parents set the appetite lever, and can change
          it anytime:
        </p>

        <div className={styles.cardGrid}>
          <article className={styles.card}>
            <p className={styles.cardMeta}>Appetizer · ~10–15%</p>
            <h3 className={styles.cardTitle}>The Wonder Wall</h3>
            <p className={styles.cardBody}>
              Pure curiosity and daily exploration across five doorways—<em>Look, Wonder, Listen,
              World,</em> and <em>Story</em>. No pass/fail tests, no syllabus pressure, and variable
              depth whenever a child wants to pull the thread further.
            </p>
          </article>

          <article className={styles.card}>
            <p className={styles.cardMeta}>Focused · ~25–40%</p>
            <h3 className={styles.cardTitle}>&ldquo;Wonder Wall + Salmon&rdquo;</h3>
            <p className={styles.cardBody}>
              Not looking for a twelve-course meal, but you know exactly what you want to strengthen:
              pair the Wonder Wall with one or two rigorous Subject Cartridges—such as multiplication
              and fractions, or structured writing—on your family&rsquo;s own schedule.
            </p>
          </article>

          <article className={styles.card}>
            <p className={styles.cardMeta}>Full Omakase · up to ~80%</p>
            <h3 className={styles.cardTitle}>Complete Homeschool Spine</h3>
            <p className={styles.cardBody}>
              Cumulative, grade-level Subject Cartridges with explicit worked demonstrations, guided
              practice, cold delayed recall, and independent external standardized benchmarks—paired
              with the off-screen 20% to build a full 100% education.
            </p>
          </article>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="contract-heading">
        <h2 id="contract-heading" className={styles.h2}>
          4. The honest 80% / 20% contract—and where Quark sits today
        </h2>
        <p>
          We would rather tell parents the plain truth up front than overpromise what software can
          do:
        </p>

        <div className={styles.splitBar} role="img" aria-label="15 percent built today, 65 percent community roadmap toward 80 percent digital ceiling, and 20 percent non-negotiable off-screen education">
          <div className={styles.splitToday} />
          <div className={styles.splitGoal} />
          <div className={styles.splitOffscreen} />
        </div>
        <div className={styles.splitLegend}>
          <span className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: "#1f5c43" }} />
            <strong>Today (~10–15%):</strong> Wonder Wall prototype, Boat math &amp; Kernel sandbox
          </span>
          <span className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: "#9cc0ae" }} />
            <strong>Goal (~80% ceiling):</strong> Full community-built Subject &amp; Benchmark Cartridges
          </span>
          <span className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: "#d9c39e" }} />
            <strong>Always off-screen (20%):</strong> Paper, real books, hands-on labs &amp; people
          </span>
        </div>

        <div className={`${styles.callout} ${styles.calloutCaution}`}>
          <p className={styles.calloutLabel}>Where Quark Tutor actually stands today</p>
          <p className={styles.calloutText}>
            Based on cognitive science, a carefully guarded digital tutor can eventually carry roughly{" "}
            <strong>80%</strong> of academic instruction. <strong>Today, Quark is nowhere near 80% yet</strong>
            —it is an early open-source foundation sitting around <strong>10–15%</strong> (the
            sandboxed Kernel, on-device voice pipeline, Wonder Wall prototype, and early math{" "}
            <em>Boat</em> Cartridge). Using it for 10–15% is completely welcome right now, and we are
            inviting parents, teachers, researchers, and engineers to help build and audit the rest of
            the 80%.
          </p>
        </div>

        <p>
          Even in an ideal world where the 80% is complete, software stops at 80%. Reaching{" "}
          <strong>100%</strong>—a truly complete education capable of thriving on real outside
          standardized exams and in real life—always requires the{" "}
          <strong>non-negotiable 20% off-screen</strong>:
        </p>
        <ul className={styles.plainList}>
          <li>
            <strong>Handwriting and paper scratchwork:</strong> Working math steps with pencil on
            paper, drawing diagrams, and writing sentences by hand without autocomplete.
          </li>
          <li>
            <strong>Real physical chapter books:</strong> Sustained, unhurried reading on paper where
            comprehension deepens instead of skimming down a screen.
          </li>
          <li>
            <strong>Hands-on kitchen-table science, art, and music:</strong> Measuring, building,
            mixing, sketching, and playing real instruments in the physical world.
          </li>
          <li>
            <strong>Human conversation, dinner-table handoffs, and community:</strong> Parents,
            siblings, mentors, and peers—which is why Quark&rsquo;s help ladder hands off to a person
            at home rather than pretending a screen is a child&rsquo;s friend.
          </li>
        </ul>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="next-heading">
        <h2 id="next-heading" className={styles.h2}>
          Audit the evidence, try the prototype, or help build it
        </h2>
        <p>
          Every core educational claim behind Quark Tutor is being audited openly against
          peer-reviewed research—including where the research forces us to revise our own early
          rules. Start with our first two audits, click through the distraction-free Wonder Wall
          preview, or inspect the open repository directly.
        </p>

        <div className={styles.actionRow}>
          <Link href="/research" className={styles.primaryLink}>
            Explore the living research audits
          </Link>
          <Link href="/wall" className={styles.secondaryLink}>
            Try the Wonder Wall preview
          </Link>
          <a href={REPO_URL} className={styles.secondaryLink} target="_blank" rel="noreferrer">
            GitHub (MIT + CC BY 4.0)
          </a>
        </div>
      </section>
    </SiteChrome>
  );
}
