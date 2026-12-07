# Brief: public mission and living research website framework

**Phase 1 work on `phase-1-kernel`.** Drafted 7 December 2026 in the chat. Board row: "Public mission & living research website framework", at *next*, under the project *The public website (quarktutor.org)*. The board, `docs/decisions.md`, and this brief carry uncommitted chat updates on `phase-1-kernel`: on go Code commits them with the row moved to *building*.

**Status: ready.**

**Size:** a slice. Builds the local/repo public website framework (`/`, `/research`, `/wall`) and production cloud-speech cost guard, with zero DNS, Vercel, Supabase, or `../quark` changes in this job.

## Why

Most commercial tutoring websites are recurring-monthly-revenue funnels dressed in fake scarcity, dopamine game hooks, and *"make homework battles disappear in 2 minutes"* sales copy. Quark Tutor has nothing to sell: it is an open, zero-profit community project (MIT code + CC BY 4.0 shared curriculum) asking parents, educators, and developers to help solve a real problem.

Before connecting `quarktutor.org` live on Vercel (and before IRS 501(c)(3) or grant reviewers inspect the site), we need the website's framework in place:
1. A plain-spoken **home page (`/`)** stating the problem, why a small Trusted Kernel + Sandboxed Cartridges + Open Commons can solve it, how the **Omakase appetite dial** lets a family choose anywhere from a 10–15% curiosity appetizer (the Wonder Wall) up to an 80% full homeschool subject spine, and **up-front 80% / 20% honesty** (where Quark actually sits today vs. the 80% goal, and what the non-negotiable 20% off-screen looks like to reach 100% on real outside standardized exams).
2. A **living, extensible `/research` framework** where Quark's educational assumptions are openly audited against peer-reviewed cognitive science—pros, cons, and limits included—starting with **two foundational audits** so more audits can be added cleanly over time without redesigning the site.
3. Moving the interactive Wonder Wall prototype from `/` to **`/wall`**, with paid cloud speech calls gated in production so public web visitors cannot run up a Google Cloud or Groq bill once deployed.

Brandon, 7 December 2026:
- "getting the foundational theory captured as accurately as we can and putting it on our website is important for parents to read. this is way more important than the usual advertising crap most tutor websites have."
- "essentially, if we're asking a community to form to solve a problem, what is that problem exactly? what does all the research say about the problem? why is quark potentially a solution to the problem if we build it correctly (kernel, cartridge)."
- "i view the tutor as sort of a chef at a sushi restaurant when you order omakase... do you want a full 12 course meal (homeschool for all the required curriculum points for a 2nd grader) or do you just want an appetizer today (wonderwall, build interest, maybe a focused topic or two) a parent can say I'm not super hungry but I do like salmon (wonderwall plus math maybe)."
- "we believe, based on all available research, that quark can help with 80% of what is required for a complete education (probably way less than 80% as it sits today, but in an ideal world 80%). and then talk about how the last 20% happens."
- "we don't need to audit all of our educational claims just yet. just a couple is enough to get the framework of the website up, and then we can add our audits as we do them. but yes, there are things like 'hint don't tell' which we've made core requirements but probably need a deeper dive. because as it turns out I don't think it's always true. sometimes demonstrate first is the appropriate teaching method, then we ask questions."

## What is true when this is done

1. **`/` is the plain-spoken, zero-hype public home page of Quark Tutor.**
   - Warm, calm, book-like reading typography matching Quark's `#f4f0e6` paper aesthetic—zero fake scarcity, zero countdowns, zero marketing slogans, and zero `"AI"` added to user-facing product names (`Quark Tutor`, `Wonder Wall`).
   - Clearly covers four things in plain English for parents and potential contributors:
     - **The problem:** One-pace classrooms leave half the room bored and half behind; screen/social-media habits erode sustained attention and useful intelligence; commercial ed-tech optimizes for subscription retention and game hooks rather than durable learning; 1-on-1 human tutoring works ($d \approx 0.79$) but costs more than most families can pay.
     - **Why Kernel + Cartridges + Shared Commons:** A tiny Trusted Kernel enforces parent authority (quick belief quiz, equal co-guardian say, unilateral blackballs, 6-digit screen linking, zero engagement hooks, strict child privacy) while hermetically sandboxed Cartridges let an open community build and share high-quality materials from freely available knowledge without ToS gray areas.
     - **The Omakase lever (choose your family's appetite):** From *Appetizer (~10–15%)* (the Wonder Wall—pure interest and exploration, no tests or syllabus) to *Focused / "Wonder Wall + Salmon" (~25–40%)* (Wonder Wall plus chosen rigorous subject Cartridges like Math or Writing) to *Full Omakase (~80%)* (complete grade-level homeschool subject spine aimed at real external standardized benchmarks).
     - **The Honest 80% / 20% Contract (and where we sit today):** Plain statement that empirical research suggests a well-guarded tutor can eventually carry **~80%** of academic instruction; **today** Quark is an early open-source foundation (~10–15%: Wonder Wall prototype + early math) inviting contributors to help build the 80%; and reaching **100%** for a complete education requires the **20% off-screen** (handwriting & paper scratchwork, real physical chapter books, hands-on kitchen-table science/art/music, and human community/handoffs).
   - Links cleanly to `/research`, `/wall` (*Try the Wonder Wall preview*), and the public GitHub repository (`https://github.com/quark-tutor/quark-tutor`), noting MIT + CC BY 4.0 licensing.
2. **`/research` (and `/research/[slug]` or structured expandable/linked audit pages) is an extensible living research framework seeded with two thorough audits.**
   - Backed by a clean, typed data/content registry (and mirrored in `docs/06-research-foundation.md`) where adding Audit #3, #4, etc. later requires adding one structured entry—no layout rewrite.
   - Each audit follows a consistent, honest template: **The Claim / Question · How the Cognitive Mechanism Works · What Peer-Reviewed Evidence Shows (with real citations & effect sizes) · Pros, Cons & Competing Biases · How This Shapes (or Changes) Quark's Design**.
   - **Seeded Audit 1 — Building Useful Intelligence: Crystallized Knowledge, Working Memory, Automaticity & the Zone of Proximal Development:**
     - Explains how Cattell–Horn–Carroll *Fluid vs. Crystallized Intelligence*, Baddeley/Sweller *Working Memory* (~3–5 items) vs. *Long-Term Memory*, *Automaticity* (freeing the working-memory desk), Scarborough's *Reading Rope* (why comprehension in grades 2–6 rests on background knowledge and morphology), and Vygotsky's *Zone of Proximal Development* (operationalized as the optimal challenge zone) fit together as one mechanism—and why screen clutter and passive skimming degrade it.
   - **Seeded Audit 2 — "Hint, Don't Tell" Examined: When to Demonstrate First, When to Hint, and When to Test Cold:**
     - Directly audits Quark's own Founding Rule #3 (*"Hints, never answers"*) against cognitive science (Geary's *biologically primary vs. secondary knowledge*; Sweller's *Worked-Example Effect* and *Expertise Reversal Effect*; Koedinger, Corbett & Perfetti's 2012 *KLI Framework*; Bastani et al.'s 2025 *PNAS* RCT showing unguarded AI boosted practice +48% while harming unassisted test scores -17%; VanLehn 2011 $d = 0.76$ vs. $0.79$; Dunlosky et al. 2013; Kulik & Fletcher 2016 on external standardized tests vs. self-grading).
     - Concludes plainly that *"hint, don't tell"* is **wrong** as a universal rule on brand-new biologically secondary skills (where forcing novices to guess wastes working memory—**explicit demonstration / worked examples must come first**), **right** during guided practice (preventing the AI crutch), and **insufficient** on mastery verification (which requires **zero-hint checks + delayed recall** aligned over time to external standardized benchmarks).
   - Also includes a clear *"Open Questions Queue"* listing upcoming claims we plan to audit next (e.g., game mechanics that teach vs. entertainment hooks; oral reading fluency vs. silent screen reading; external standardized benchmarks for homeschool verification) so visitors see `/research` is an active scientific audit, not finished dogma.
3. **`/wall` hosts the interactive Wonder Wall preview cleanly.**
   - Moving from `/` to `/wall` preserves every existing Wonder Wall tile (`Look · Wonder · Listen · World · Story · Boat`), distraction-free `Back to wall` chrome, `?lab=1` hidden engineering inspector, and on-device WebGPU STT.
   - Public reading pages (`/` and `/research`) allow normal mobile/tablet pinch-to-zoom (do not lock `userScalable: false` site-wide if it blocks reading zoom on `/` and `/research`), and `app/layout.tsx` metadata uses clean public titles/descriptions rather than `"Kernel & Voice Sandbox Spike"`.
4. **Public cloud-speech cost guard is enforced and tested.**
   - In `NODE_ENV === "production"`, `/api/speech/say` (when an MP3 is not already in cache) and `/api/speech/hear` refuse live paid Google Cloud / Groq API calls unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1` is explicitly set (returning a calm `503` JSON message so `/wall` falls back gracefully on the public preview without throwing uncaught errors, while local `npm run dev` / `npm run dev:ipad` continues working unchanged).
   - Covered by automated Vitest unit tests (`npm test`).

## What Code will meet (read by the chat, 7 Dec; check each)

- `app/page.tsx` is currently 5 lines returning `<KernelShell />` directly. Moving `<KernelShell />` to `app/wall/page.tsx` frees `app/page.tsx` for the public home page.
- `app/layout.tsx` sets `"Quark Tutor — Kernel & Voice Sandbox Spike"` and `maximumScale: 1, userScalable: false` across the whole app; export route-appropriate metadata and keep public prose pages zoomable.
- `app/kernel-shell.tsx` and `app/kernel.module.css` hold the Wonder Wall preview UI (`#f4f0e6` background, `#1c221e` ink, `#1f5c43` forest accent); reuse or complement that calm visual language for `/` and `/research` and add a subtle link back to `/` from `/wall`'s wall-overview header (never inside an open Cartridge, where Rule 7 keeps only `Back to wall`).
- `app/api/speech/say/route.ts` and `app/api/speech/hear/route.ts` currently call Google Cloud / Groq whenever credentials exist; add a clean production guard helper with Vitest coverage.
- `CLAUDE.md` Rule 3 states *"Hints, never answers"*; do not rewrite `CLAUDE.md`'s founding rules unilaterally—Audit 2 examines when demonstration precedes hinting in rigorous Cartridges, and `docs/decisions.md` already records Brandon's 7 Dec refinement.

## Stops

1. **After reading: the one-page design.**
   - Check branch (`phase-1-kernel`), `git status`, and current files.
   - Write Stop 1 to `docs/reports/2026-12-07-website-framework.md` first, then print it:
     - route & navigation structure (`/`, `/research`, `/wall`);
     - how `/research` audits are structured in code + `docs/06-research-foundation.md` so future audits drop in cleanly;
     - how the production cloud-speech cost guard works while keeping local `dev` / `dev:ipad` untouched;
     - any open question not settled here, with recommended answer, ending *"reply go to take all of these"*.
   - On **go**, pull/rebase `origin/phase-1-kernel`, move this row to `building` in `docs/board.md`, and commit `docs/board.md`, `docs/decisions.md`, `docs/website-framework-slice.md`, and `docs/reports/2026-12-07-website-framework.md` explicitly by name.
2. **First touch: `/` and `/research` running locally.**
   - As soon as `/` and `/research` (with the two audits) and `/wall` render cleanly on local HTTP, verify in the browser, save screenshots under `docs/reports/2026-12-07-website-framework/` (or untracked if public-repo rules prefer—note `CLAUDE.md` forbids screenshots only for `docs/bugs.md`, and commit no child names anywhere), write Stop 2 to `docs/reports/2026-12-07-website-framework.md`, and pause so Brandon can check tone and direction before final polish.
3. **Your look (under 10 minutes) → the plate.**
   - Code runs all objective checks itself first (`npm test`, `npm run typecheck`, `npm run build`, route rendering, links, production cloud-speech cost-guard tests, and verifying `/wall` inside an open Cartridge still shows only `Back to wall` at top).
   - Write Stop 3 (*Your look*) to `docs/reports/2026-12-07-website-framework.md` with four standalone checks for Brandon (opening locally, e.g. `npm run dev` on `http://localhost:3000`):
     1. **Home page (`/`):** Read `/` top to bottom—does it explain the problem, the Omakase appetite choices (10% to 80%), and the honest 80% / 20% contract in your voice without sounding like ed-tech sales copy? `Pass □ Fail □`
     2. **Research framework & Audit 1 (`/research`):** Read Audit 1 (*Crystallized Intelligence, Working Memory, Automaticity & ZPD*)—is the science clear and readable for a parent without talking down to them? `Pass □ Fail □`
     3. **Audit 2 (`/research`):** Read Audit 2 (*When to Demonstrate First, When to Hint, and When to Test Cold*)—does it capture why `"hint, don't tell"` needs explicit demonstration first on new material and cold unhinted checks for mastery? `Pass □ Fail □`
     4. **Wonder Wall preview (`/wall`):** Click from `/` into `/wall` and open any tile—is the wall preview intact and distraction-free (`Back to wall` only at top)? `Pass □ Fail □`
   - Wait for Brandon's `/wwc:close` (or `close`) or `/wwc:release` (or `release`), ending with the independent 4-line `readback` subagent.

## Decided already (do not reopen)

- **Zero marketing hype, zero engagement hooks, zero `"AI"` in product names.**
- **Two initial research audits only** in this slice, inside an extensible `/research` framework ready for future audits.
- **Honest 80% / 20% framing** (including honest disclosure that Quark is ~10–15% today and inviting contributors to help build the 80%).
- **Move Wonder Wall preview to `/wall`** and keep open-Cartridge top chrome strictly to `Back to wall` (Rule 7).
- **No Vercel or GoDaddy DNS changes in this slice** (that is the next slice, *Live Vercel deployment & domain redirects (`quarktutor.org`)*).
- **Hands off `../quark` and named-file `git add` only.**

## Not in this job

- Connecting Vercel or changing GoDaddy DNS records for `quarktutor.org`, `quark-tutor.org`, or `quark-ai.org`.
- Auditing every remaining educational claim beyond the first two seeded audits.
- Wiring Supabase, guardian login, or the interactive belief quiz (`Quick parent setup, belief quiz & screen linking`).
