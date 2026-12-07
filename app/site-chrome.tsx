import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./site.module.css";

export const REPO_URL = "https://github.com/quark-tutor/quark-tutor";

export function SiteChrome({
  active,
  children,
}: {
  active: "home" | "research" | "beliefs";
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <div className={styles.headerWrap}>
        <header className={styles.header}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandName}>Quark Tutor</span>
            <span className={styles.brandTag}>quarktutor.org</span>
          </Link>

          <nav className={styles.nav} aria-label="Primary navigation">
            <Link
              href="/"
              className={`${styles.navLink} ${active === "home" ? styles.navLinkActive : ""}`}
            >
              Mission
            </Link>
            <Link
              href="/research"
              className={`${styles.navLink} ${active === "research" ? styles.navLinkActive : ""}`}
            >
              Research
            </Link>
            <Link
              href="/beliefs"
              className={`${styles.navLink} ${active === "beliefs" ? styles.navLinkActive : ""}`}
            >
              Beliefs
            </Link>
            <Link href="/wall" className={styles.navLink}>
              Wonder Wall
            </Link>
            <a href={REPO_URL} className={styles.navLink} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </nav>
        </header>
      </div>

      <main className={styles.main}>{children}</main>

      <div className={styles.footerWrap}>
        <footer className={styles.footer}>
          <div>
            <strong>Quark Tutor</strong> — open, zero-profit tutoring built for parents. Code under{" "}
            <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
              MIT
            </a>
            ; documentation &amp; shared curriculum under{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            . Zero child names on kid screens.
          </div>
          <div className={styles.footerLinks}>
            <Link href="/">Mission</Link>
            <Link href="/research">Research</Link>
            <Link href="/beliefs">Beliefs</Link>
            <Link href="/wall">Wonder Wall</Link>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
