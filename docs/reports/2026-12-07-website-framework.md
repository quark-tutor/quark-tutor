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

---

## Stop 3 — Your look (ready for Brandon's look → the plate)

**Recorded:** 7 December 2026 (`11:11 -10:00`, ~2.8 hours since `go` on an 8-hour slice)
**Local preview:** `http://localhost:3000/` (`npm run dev` running cleanly)
**Local verification screenshots (gitignored, not committed):** `docs/reports/2026-12-07-website-framework/` (`home.png`, `home-lower.png`, `research-principles.png`, `research-concepts.png`, `concept-worked-examples.png`, `beliefs.png`, `wall-overview.png`, `wall-open-cartridge.png`)

### Couldn't check
- **Physical mobile/iPad pinch-to-zoom gesture:** Verified `<meta name="viewport" content="width=device-width, initial-scale=1">` in the rendered DOM (no `user-scalable=no` or `maximum-scale=1`), but could not perform a real touchscreen pinch-zoom gesture on an iPad/phone.
- **Live paid Google Cloud / Groq API calls:** Intentionally did not invoke live paid cloud TTS/STT APIs in tests or browser checks; the production cost guard (`NODE_ENV === "production"` returning HTTP `503` unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1`, while serving cached MP3s at \$0) is verified by automated Vitest unit and route tests (`kernel/speech/cost-guard.test.ts`).
- **Live Vercel deployment and GoDaddy DNS (`quarktutor.org`):** Out of scope for this slice (tracked as the next slice on `docs/board.md`).
- **JS `getComputedStyle` inspection in the browser sandbox:** The sandboxed browser tool does not allow `page.evaluate`, so `#ffffff` / `#202122` / `#3366cc` and `/wall`'s `#f4f0e6` colors were verified directly from the served CSS module and inspected visual screenshots.

### What was done (including Stop 2 revisions)
1. **Crisp Wikipedia-style public theme (`app/site.module.css`, `app/layout.tsx`, `app/site-chrome.tsx`, `app/wall/page.tsx`):**
   - Replaced the beige/forest-green blog look on public pages (`/`, `/research`, `/research/[slug]`, `/beliefs`) with crisp `#ffffff` white background, `#202122` ink, light gray `#eaecf0` / `#c8ccd1` / `#a2a9b1` structural borders, `#f8f9fa` info panels, `#3366cc` link blue, and a wider `1080px` information-first layout.
   - Left `/wall`'s distraction-free kid screen visually untouched on its `#f4f0e6` paper background.
   - Added `docs/reports/**/*.png` to `.gitignore` and untracked all binary PNGs from git (`git ls-files "*.png"` is empty).
2. **Home page `/` rewritten (`app/page.tsx`):**
   - Wikipedia-cadence welcome box: `"Welcome to Quark,"` with subline `"the open-source tutor anyone can train."` and a positive lead framing Quark as an open-source, zero-profit tutor grounded in cognitive science and built to honor parents' belief systems (MIT code + CC BY 4.0 shared curriculum).
   - Replaced *"The problem"* with *"1. The opportunity"* (one-on-one & small-group tutoring efficacy over conventional classrooms and the opportunity to make open tutoring freely available at a fraction of the marginal cost).
   - Retained Sections 2 (*Trusted Kernel + Sandboxed Cartridges + Open Commons*), 3 (*The Omakase lever*: Appetizer ~10–15%, Focused ~25–40%, Full Omakase up to ~80%), and 4 (*The honest 80% / 20% contract* including ~10–15% built today and the 20% off-screen).
3. **Research flipped upside-down (`content/research/`, `app/research/`, `docs/06-research-foundation.md`):**
   - `/research` now opens directly with Quark's **8 Core Design Principles** (*1. Minimalist kid screens* through *8. Respect the 80% / 20% off-screen split*), framed plainly as how we believe children learn effectively until better evidence proves otherwise.
   - Replaced the two long essays with **8 individual, conclusions-first concept entries** (*Working Memory & Cognitive Load*, *Crystallized Intelligence*, *Automaticity*, *Reading Rope & Background Knowledge*, *Zone of Proximal Development*, *Worked Examples & Secondary Knowledge*, *Guarded Practice vs. AI Crutches*, *Spaced Retrieval & External Benchmarks*), each opening with `Conclusion:` and `Why it matters to Quark:` and providing 24 verified clickable outbound DOI / NBER / Google Scholar links, plus the 4-item Open Questions Queue and dedicated statically generated `/research/[slug]` pages.
   - Updated `docs/06-research-foundation.md` and `content/research/concepts.test.ts` to match.
4. **Top-level `/beliefs` tab added (`app/beliefs/page.tsx`, `app/site-chrome.tsx`):**
   - Top navigation updated to `Mission · Research · Beliefs · Wonder Wall · GitHub`.
   - `/beliefs` explains why hidden worldviews break trust in education, states Quark's non-negotiable floor (Founding Rule #1: not a brainwashing engine — teaches how to think, never hides honest disagreement, never uses fear/shame/contempt), and details the 6 parent-authority safeguards (Belief Quiz, timing & perspective choices, equal co-guardian say, unilateral one-tap blackballs, disagreements defaulting to parent-led at home, and guardian review before anything reaches a child).
5. **Production cloud-speech cost guard (`kernel/speech/cost-guard.ts`, `app/api/speech/*`, `kernel/speech/google-cloud.ts`):**
   - Refuses uncached `/api/speech/say` and all `/api/speech/hear` requests in `NODE_ENV === "production"` with HTTP `503` (`PUBLIC_CLOUD_SPEECH_PAUSED`) unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1` is set; serves already-cached MP3s at \$0 cost; keeps local `dev` / `dev:ipad` unchanged.

### Code's checks

1. **Automated tests, typecheck & production build**
   - **Where:** Repo root (`phase-1-kernel`), clean local tree after Stop 2 revisions.
   - **Do:** Run `npm test`, `npm run typecheck`, and `npm run build`.
   - **See:** All Vitest suites green (including cloud-speech cost-guard unit/route tests and research principle/concept/URL integrity tests), `0` TypeScript errors, and all static/SSG/dynamic routes compiled cleanly.
   - **Pass:** `npm test` passed `6/6` files (`20/20` tests in `366 ms`); `npm run typecheck` passed with `0` errors; `npm run build` compiled in `501 ms` and built `17/17` routes (`/`, `/beliefs`, `/research`, all 8 `/research/[slug]` SSG pages, `/wall`, and `/api/speech/*`).

2. **Home page `/` layout, copy, navigation & zoomable viewport**
   - **Where:** `http://localhost:3000/` at `1280x900` desktop viewport.
   - **Do:** Open `/`, inspect `<meta name="viewport">`, top nav links, welcome box, Sections 1–4, console errors, and screenshots.
   - **See:** White `#ffffff` background, `#202122` ink, `#3366cc` links, viewport `width=device-width, initial-scale=1`, nav `Mission · Research · Beliefs · Wonder Wall · GitHub`, heading `"Welcome to Quark,"` / `"the open-source tutor anyone can train."`, positive lead, `"1. The opportunity"`, Sections 2–4 intact, `0` console/page errors.
   - **Pass:** All readings matched with `0` console/page errors. Local screenshots: `docs/reports/2026-12-07-website-framework/home.png` and `home-lower.png`.

3. **Research index `/research` & concept pages `/research/[slug]`**
   - **Where:** `http://localhost:3000/research`, `/research/worked-examples-secondary-knowledge`, and `/research/guarded-practice-vs-ai-crutches`.
   - **Do:** Click `Research` from `/`, inspect the Core Design Principles table and all 8 concept entries, count clickable outbound `https://` links, and click through concept detail pages.
   - **See:** `Core Design Principles (1–8)` at top of `/research`, all 8 concept entries below starting with `Conclusion:` and `Why it matters to Quark:`, clickable DOI/Scholar links, `Open Questions Queue` at bottom, and clean dedicated `/research/[slug]` pages with `0` errors.
   - **Pass:** Verified all 8 principles, all 8 concept entries, `24` clickable outbound primary source links (`21` DOI + `3` Google Scholar), `5` primary sources on `Worked Examples & Secondary Knowledge`, `4` primary sources on `Guarded Practice vs. AI Crutches` (including Bastani et al. 2025 +48%/-17% and VanLehn 2011 `d = 0.76`/`0.79`), `0` console/page errors. Local screenshots: `research-principles.png`, `research-concepts.png`, `concept-worked-examples.png`.

4. **Beliefs & Parent Authority `/beliefs`**
   - **Where:** `http://localhost:3000/beliefs`.
   - **Do:** Click `Beliefs` in the top navigation bar and inspect heading, sections, safeguards table, and console errors.
   - **See:** White Wikipedia styling, `Beliefs & Parent Authority`, hidden-worldview section, Founding Rule #1 floor, all 6 parent-authority safeguards in table, `0` console/page errors.
   - **Pass:** All 4 sections and all 6 safeguards verified with `0` console/page errors. Local screenshot: `beliefs.png`.

5. **Wonder Wall preview `/wall` & open-Cartridge Rule 7 isolation**
   - **Where:** `http://localhost:3000/wall` (overview and open `Look` Cartridge).
   - **Do:** Click `Wonder Wall` in the top nav, verify `#f4f0e6` background, 6 tiles, and `← Quark Tutor` link on overview; click `Look` and inspect `<header>` and `<iframe>` inside the open Cartridge.
   - **See:** `#f4f0e6` warm paper background untouched; 6 tiles + subtle `← Quark Tutor` on overview; inside open `Look` Cartridge, `<header>` has strictly `1` child button (`Back to wall`), `0` links, `0` nav elements, `0` sibling tiles, `<iframe sandbox="allow-scripts" title="Look">`, and outer voice/answer controls below.
   - **Pass:** Verified exact DOM readings and visually inspected the open-Cartridge screenshot (`0` console/page errors). Local screenshots: `wall-overview.png`, `wall-open-cartridge.png`.

6. **Public repository hygiene & hard boundary check**
   - **Where:** Git index and working tree in `quark-tutor`.
   - **Do:** Run `git ls-files "*.png"` and audit modified files for child names, secrets, or edits to `../quark`.
   - **See:** Zero tracked PNGs, zero child names, zero secrets, and `../quark` completely untouched.
   - **Pass:** `git ls-files "*.png"` returned empty; `.gitignore` ignores `docs/reports/**/*.png`; zero child names or secrets; `../quark` untouched.

### Found, not built
- `next dev` renders Next.js's small bottom-left `N` dev-mode indicator badge during local preview only (it does not appear in `npm run build` / production) — nothing breaks for users.

### Your look

**Estimated time:** ~8 minutes (under 10 minutes). Local preview is live at `http://localhost:3000/`.

1. **Home page (`/`):** Open `http://localhost:3000/` (local reference: `docs/reports/2026-12-07-website-framework/home.png`) — read top to bottom: does the crisp white Wikipedia-style layout, `"Welcome to Quark, the open-source tutor anyone can train."` opening, *"1. The opportunity"* framing, Omakase appetite choices (10% to 80%), and honest 80% / 20% contract read right in your voice?
   **Pass □ Fail □ — if fail, what you saw**

2. **Research principles & conclusions-first index (`/research`):** Open `http://localhost:3000/research` (local reference: `docs/reports/2026-12-07-website-framework/research-principles.png`) — review the 8 Core Design Principles at the top and the conclusions-first concept entries below: is this scannable and genuinely useful for parents and contributors without feeling like a book report?
   **Pass □ Fail □ — if fail, what you saw**

3. **Demonstrate first / Hint / Test cold (`/research/worked-examples-secondary-knowledge` & `/research/guarded-practice-vs-ai-crutches`):** Open `http://localhost:3000/research/worked-examples-secondary-knowledge` and click next to `http://localhost:3000/research/guarded-practice-vs-ai-crutches` (local reference: `docs/reports/2026-12-07-website-framework/concept-worked-examples.png`) — do these capture why brand-new secondary skills need demonstration first, guided practice uses hints, and mastery requires cold delayed checks against outside benchmarks, with useful clickable sources?
   **Pass □ Fail □ — if fail, what you saw**

4. **Beliefs & Parent Authority (`/beliefs`):** Open `http://localhost:3000/beliefs` (local reference: `docs/reports/2026-12-07-website-framework/beliefs.png`) — does `/beliefs` plainly state why hidden worldviews break trust, set Quark's non-negotiable anti-brainwashing floor, and accurately explain the Belief Quiz, equal co-guardian say, unilateral blackballs, parent-led defaults, and guardian review?
   **Pass □ Fail □ — if fail, what you saw**

5. **Wonder Wall preview (`/wall`):** Open `http://localhost:3000/wall` (or click `Wonder Wall` from `/`, local reference: `docs/reports/2026-12-07-website-framework/wall-open-cartridge.png`) and click any tile — is the warm paper Wonder Wall untouched and the open Cartridge distraction-free (`Back to wall` only at top)?
   **Pass □ Fail □ — if fail, what you saw**

at the last stop, type `/wwc:close` to close and hold, or `/wwc:release` to close and release — either, typed clean, is your go for the look; name a failure without it.
