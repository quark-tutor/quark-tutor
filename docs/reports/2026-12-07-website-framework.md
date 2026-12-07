# Report: Public mission and living research website framework

**Brief:** `docs/website-framework-slice.md`
**Date:** 7 December 2026
**Branch:** `phase-1-kernel` (matches brief and `CLAUDE.md`)
**Size:** a slice (8 hours; size clock started `2026-12-07 07:21:27 -10:00`)

---

## Stop 1 — After reading: the one-page design

### Where the job stands
- **Branch & working tree:** On `phase-1-kernel` (head `7a9870d`, clean baseline already released to `main` at `9c191f6`). The working tree holds only the chat's uncommitted updates named in the brief:
  - `M docs/board.md`
  - `M docs/decisions.md`
  - `?? docs/website-framework-slice.md`
- **Board (`docs/board.md`, GTD shape):** `"Public mission & living research website framework"` is at `next`, is the **top (and only) row of Next**, its dependency (*Clean baseline & GitHub repository setup*) is `live`, and **zero other rows are in hand**.
- **First commit on `go`:** Run `git pull --rebase --autostash origin phase-1-kernel`, move this row to `building` (top of table, `7 Dec 2026`, `Where: docs/website-framework-slice.md`), and commit explicitly by name: `docs/board.md`, `docs/decisions.md`, `docs/website-framework-slice.md`, and `docs/reports/2026-12-07-website-framework.md`.
- **Stops, risks, and guardrails check:**
  - **Stops (all 3 pass the WWC test):**
    1. **Stop 1 (now):** Direction check after reading.
    2. **Stop 2 (*First touch*):** Direction and tone check as soon as `/`, `/research`, and `/wall` render locally in the browser, before final polish.
    3. **Stop 3 (*Your look*, ~8 minutes, under 10):** Four standalone judgment checks for Brandon after Code completes all objective checks (`npm test`, `npm run typecheck`, `npm run build`, route/link/Rule-7 browser checks, and cost-guard tests), waiting for `/wwc:close` or `/wwc:release`.
  - **Risky steps:** Zero live database, zero Vercel/GoDaddy DNS, zero real-person sends, zero secrets, and zero touches to `../quark`. Paid cloud speech endpoints (`/api/speech/say`, `/api/speech/hear`) are explicitly guarded in production by this slice and will not be called live during automated tests. Because `github.com/quark-tutor/quark-tutor` is public, zero child names or secrets will appear in any file or screenshot, and Rule 7 (`Back to wall` only inside an open Cartridge) remains intact.
  - **Deny list & Brandon's hands:** Checked `C:\Users\BrandonReisen\.claude\settings.json` (no repo `.claude/settings.json`). No planned command meets the deny list, and no step between `go` and the plate needs Brandon's hands.

---

### One-page design

#### 1. Route & navigation structure (`/`, `/research`, `/research/[slug]`, `/wall`)
- **Shared visual system (`app/layout.tsx`, `app/site.module.css`, `app/site-chrome.tsx`):**
  - Keeps Quark's calm paper palette (`#f4f0e6` background, `#1c221e` ink, `#1f5c43` / `#1f4f3b` forest accent, `#fffdf8` cards, Georgia serif headings/prose accents paired with clean system sans UI labels). Zero marketing hype, zero streaks/badges/popups, and zero `"AI"` in user-facing product names (`Quark Tutor`, `Wonder Wall`).
  - Updates `app/layout.tsx` metadata from `"Kernel & Voice Sandbox Spike"` to clean public `Quark Tutor` defaults with a route title template (`%s — Quark Tutor`).
  - Removes `maximumScale: 1, userScalable: false` from root `viewport` so mobile/tablet visitors can pinch-to-zoom on `/` and `/research` (while `/wall` keeps CSS `touch-action: manipulation` on buttons and `touch-action: none` on the Hold-to-Talk button).
  - Public reading pages (`/`, `/research`, `/research/[slug]`) share a quiet top header (`Quark Tutor`, `Mission`, `Research`, `Wonder Wall`, `GitHub`) and plain footer noting MIT code + CC BY 4.0 shared curriculum licensing.
- **`/` (`app/page.tsx`) — Plain-spoken public home page:**
  - Covers the four sections in plain English for parents and contributors:
    1. **The problem:** One-pace classrooms, screen/social-media attention erosion, commercial ed-tech retention hooks, and the 1-on-1 tutoring cost gap ($d \approx 0.79$).
    2. **Why Kernel + Cartridges + Open Commons:** Tiny Trusted Kernel enforcing parent authority (belief quiz, equal co-guardian say, unilateral blackballs, 6-digit linking, zero engagement hooks, zero child names on kid screens/audio) + hermetically sandboxed Cartridges (`<iframe sandbox="allow-scripts">`, `connect-src 'none'`) + Open Commons from freely available knowledge with zero ToS gray areas.
    3. **The Omakase lever (choose your family's appetite):** *Appetizer (~10–15%)* (Wonder Wall curiosity), *Focused / "Wonder Wall + Salmon" (~25–40%)* (Wonder Wall + chosen rigorous subject Cartridges), and *Full 12-Course Omakase (~80%)* (complete homeschool spine aimed at external standardized benchmarks).
    4. **The Honest 80% / 20% Contract (and where Quark sits today):** Empirical ceiling (~80% academic instruction), honest disclosure that Quark is ~10–15% today (Wonder Wall prototype + early math `Boat`) inviting contributors to help build the 80%, and the non-negotiable 20% off-screen (handwriting & paper scratchwork, physical chapter books, hands-on kitchen-table labs/art/music, human community/handoffs) required to reach 100%.
  - Links directly to `/research`, `/wall` (*Try the Wonder Wall preview*), and `https://github.com/quark-tutor/quark-tutor`.
- **`/wall` (`app/wall/page.tsx` + `app/kernel-shell.tsx`):**
  - Hosts `<KernelShell />` with all six tiles (`Look · Wonder · Listen · World · Story · Boat`), `?lab=1` hidden inspector, and on-device WebGPU STT preserved.
  - Adds a quiet `← Quark Tutor` link back to `/` on the **wall overview** header (`!activeCartridge`) only. Inside an **open Cartridge**, Rule 7 stays untouched: only the single `Back to wall` button at top and the voice/answer bar below.

#### 2. Extensible `/research` framework & `docs/06-research-foundation.md`
- **Typed content registry (`content/research/types.ts`, `content/research/audits.ts`):**
  - Each audit is a typed `ResearchAudit` object with `slug`, `number`, `title`, `dateAudited`, `status`, `summary`, and the five consistent sections: **The Claim / Question**, **How the Cognitive Mechanism Works**, **What Peer-Reviewed Evidence Shows** (with real citations & effect sizes), **Pros, Cons & Competing Biases**, and **How This Shapes (or Changes) Quark's Design**, plus a typed `citations` list.
  - Adding Audit #3+ later requires appending one structured entry to `RESEARCH_AUDITS` (no layout or routing edits); `app/research/[slug]/page.tsx` statically generates every audit route via `generateStaticParams`.
  - Automated Vitest test (`content/research/audits.test.ts`) validates unique slugs, sequential numbering, all required sections, and referential integrity of every `citationId`.
- **Routes:**
  - `/research`: Overview of the scientific audit method, index cards for every audit (claim, verdict, and `"Read full audit"` link), and the **Open Questions Queue** (upcoming claims: game mechanics that teach vs. entertainment hooks; oral reading fluency vs. silent screen reading; external standardized benchmarks for homeschool verification).
  - `/research/[slug]`: Dedicated book-like reading page for each audit with prev/next navigation and back link to `/research`.
- **Two seeded audits:**
  1. **`/research/building-useful-intelligence`** — *Building Useful Intelligence: Crystallized Knowledge, Working Memory, Automaticity & the Zone of Proximal Development* (Cattell–Horn–Carroll $G_f$/$G_c$, Baddeley/Cowan/Sweller working memory & cognitive load, automaticity freeing the working-memory desk, Scarborough's Reading Rope & background knowledge, Vygotsky's ZPD / optimal challenge band, and why screen clutter & passive skimming degrade durable encoding).
  2. **`/research/demonstrate-hint-test`** — *"Hint, Don't Tell" Examined: When to Demonstrate First, When to Hint, and When to Test Cold* (audits Rule 3 against Geary's biologically primary vs. secondary knowledge, Sweller's Worked-Example & Expertise Reversal effects, Koedinger/Corbett/Perfetti 2012 KLI Framework, Bastani et al. 2025 *PNAS* RCT [+48% practice / -17% unassisted exam], VanLehn 2011 [$d = 0.76$ vs. $0.79$], Dunlosky et al. 2013, and Kulik & Fletcher 2016 on external standardized tests vs. self-grading — concluding with the 3-phase loop: **demonstrate first** on new secondary skills, **hint don't tell** during guided practice, **test cold + delayed recall** for mastery).
- **Markdown mirror:** `docs/06-research-foundation.md` mirrors the framework, both audits with full citations, the Open Questions Queue, and instructions for adding future audits. `CLAUDE.md` Rule 3 is left untouched per the brief.

#### 3. Production cloud-speech cost guard
- **Pure guard module (`kernel/speech/cost-guard.ts`):**
  - `isLiveCloudSpeechAllowed(env = process.env)`: returns `true` whenever `NODE_ENV !== "production"` (so `npm run dev` and `npm run dev:ipad` keep working identically with zero extra config). In `NODE_ENV === "production"`, returns `true` **only** when `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH === "1"`; otherwise `false`.
- **Cache-first `/api/speech/say` (`app/api/speech/say/route.ts` + `readCachedPhraseMp3` in `kernel/speech/google-cloud.ts`):**
  - Validates the Cartridge allowlist first (`404` if not allowed), then checks `.speech-cache/` **without creating directories** (safe on read-only serverless filesystems). Cache hits return `200` (`audio/mpeg`, `X-Speech-Cache: HIT`) at \$0 cost even in production.
  - On cache miss, checks `checkLiveCloudSpeechGuard()` before credentials or synthesis; if blocked, returns `503` JSON (`{ error, code: "PUBLIC_CLOUD_SPEECH_PAUSED" }`) with zero Google Cloud call.
- **Guarded `/api/speech/hear` (`app/api/speech/hear/route.ts`):**
  - Checks `checkLiveCloudSpeechGuard()` up front; in production without `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1`, returns `503` JSON immediately with zero Groq or Google Cloud call.
- **Status & graceful `/wall` UX (`app/api/speech/status/route.ts`, `app/kernel-shell.tsx`, `.env.example`):**
  - `/api/speech/status` reports `cloudSpeechAllowed` and gates `googleConfigured` / `groqConfigured` behind it so production never advertises cloud keys or triggers failing cloud STT requests in `?lab=1`.
  - On `/wall`, when cloud speech is paused, clicking *Read it to me* shows a calm plain-English notice rather than a developer credential message, and on-device WebGPU Hold-to-Talk continues working locally.
- **Vitest coverage (`kernel/speech/cost-guard.test.ts` + route guard tests):** Tests dev vs. prod default vs. prod opt-in (`1`), cache-hit vs. cache-miss on `/api/speech/say`, and both providers on `/api/speech/hear`, asserting mocked cloud functions are never called when guarded.

---

### Decisions made & one small choice to confirm

**Decided (settled by the brief and records):**
- `/research` serves as the index + Open Questions Queue linking to dedicated `/research/[slug]` reading pages (`building-useful-intelligence` and `demonstrate-hint-test`) so the framework scales cleanly as audits grow.
- Root `viewport` drops `maximumScale: 1, userScalable: false` for reading zoom across `/` and `/research`.
- `CLAUDE.md` Rule 3 stays untouched; Audit 2 and `docs/decisions.md` carry the demonstrate-first refinement.

**Recommended choice:**
- **Verification screenshots at Stops 2 & 3:** Save clean browser verification screenshots under `docs/reports/2026-12-07-website-framework/` (verified free of child names, secrets, and local personal paths) and commit them alongside the report per WWC's *Code's checks* convention.
  - *On yes:* Screenshots are saved and committed with the report. (Say if you prefer them saved locally for review and left untracked instead.)

reply go to take all of these

---

## Stop 2 — First touch: `/`, `/research`, and `/wall` running locally

**Recorded:** 7 December 2026 (`08:30 -10:00`, ~10 minutes since `go` on an 8-hour slice)
**Local preview:** `http://localhost:3000/` (`npm run dev` running cleanly)

### What is built and verified so far
- **Public home page (`/`):** Plain-spoken, zero-hype mission page on Quark's `#f4f0e6` paper palette covering the problem, Trusted Kernel + Sandboxed Cartridges + Open Commons, the Omakase appetite lever (*Appetizer ~10–15%*, *Focused "Wonder Wall + Salmon" ~25–40%*, *Full Omakase up to ~80%*), and the honest 80% / 20% contract (including where Quark sits today at ~10–15% and the non-negotiable 20% off-screen), with links to `/research`, `/wall`, and `https://github.com/quark-tutor/quark-tutor` (MIT + CC BY 4.0).
- **Living `/research` framework (`content/research/`, `app/research/`, `docs/06-research-foundation.md`):**
  - `/research` index showing the 5-part audit template, both completed audits, and the 4-item **Open Questions Queue**.
  - `/research/building-useful-intelligence` (Audit 1: Crystallized Knowledge, Working Memory, Automaticity & ZPD — 13 peer-reviewed citations).
  - `/research/demonstrate-hint-test` (Audit 2: *"Hint, Don't Tell"* Examined: When to Demonstrate First, When to Hint, and When to Test Cold — 9 peer-reviewed citations, directly refining how Rule #3 applies to brand-new secondary skills).
  - Adding Audit #3+ requires appending one typed entry to `content/research/audits.ts` (and mirroring in `docs/06-research-foundation.md`) with zero layout changes.
- **Wonder Wall moved to `/wall` (`app/wall/page.tsx`, `app/kernel-shell.tsx`):**
  - All 6 tiles (`Look · Wonder · Listen · World · Story · Boat`), `?lab=1` hidden inspector, and on-device WebGPU STT preserved.
  - Subtle `← Quark Tutor` link appears on the wall overview header only; inside an open Cartridge, `<header>` contains strictly one button (`Back to wall`) per Rule 7.
  - Root `viewport` in `app/layout.tsx` now omits `maximumScale: 1` and `userScalable: false` so mobile/tablet visitors can pinch-to-zoom on `/` and `/research`.
- **Production cloud-speech cost guard (`kernel/speech/cost-guard.ts`, `/api/speech/say`, `/api/speech/hear`, `/api/speech/status`):**
  - In `NODE_ENV === "production"`, uncached `/api/speech/say` and all `/api/speech/hear` requests return HTTP `503` (`PUBLIC_CLOUD_SPEECH_PAUSED`) unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1` is explicitly set; already-cached MP3s still serve at \$0 cost (`X-Speech-Cache: HIT`), and local `dev` / `dev:ipad` stays unchanged.
- **Automated checks & browser verification:**
  - `npm test`: PASS (`6` test files, `19/19` tests including 7 cost-guard/route tests and 2 research-registry integrity tests).
  - `npm run typecheck`: PASS (`0` errors).
  - `npm run build`: PASS (`10/10` static/SSG/dynamic routes built cleanly).
  - Browser verification at `1280x900` (`http://localhost:3000`): `0` console/page errors across `/`, `/research`, `/research/building-useful-intelligence`, `/research/demonstrate-hint-test`, `/wall`, and an open `Wonder` Cartridge (`<meta name="viewport">` = `width=device-width, initial-scale=1`; open-Cartridge `<header>` = 1 child `Back to wall`, `navCount = 0`, `iframe sandbox="allow-scripts"`).
  - Screenshots saved in `docs/reports/2026-12-07-website-framework/` (verified free of child names and secrets): `home.png`, `home-omakase.png`, `home-80-20.png`, `research-index.png`, `audit-1.png`, `audit-2.png`, `wall-overview.png`, `wall-open-cartridge.png`.

### First touch — your turn
Open `http://localhost:3000/` (and click through `/research`, both audits, and `/wall`), use it for five minutes, and say what feels wrong, surprising, or worth adjusting in tone, framing, or layout before final polish and Stop 3 (*Your look*). Reply `go` if the direction looks right as-is.
