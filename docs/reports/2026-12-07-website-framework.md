# Report: Public mission and living research website framework

**Brief:** `docs/website-framework-slice.md`
**Date:** 7 December 2026
**Branch:** `phase-1-kernel`
**Closed at:** `2026-12-07T12:36:45-10:00` (on `/wwc:release` step 0)
**Cost:** cost: not read

---

## Couldn't check
- **Physical mobile/iPad touchscreen pinch-to-zoom:** Verified `<meta name="viewport" content="width=device-width, initial-scale=1">` in the rendered DOM (with `maximumScale: 1` and `userScalable: false` removed from `app/layout.tsx`), but could not perform a physical touchscreen pinch gesture on a phone or iPad.
- **Live paid Google Cloud / Groq cloud speech endpoints:** Intentionally did not call paid Google Cloud TTS/STT or Groq STT APIs during automated tests or browser verification; production gating (`NODE_ENV === "production"` returning HTTP `503` unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1`, while serving cached MP3s at $0) is verified by automated Vitest unit and route tests (`kernel/speech/cost-guard.test.ts`).
- **Live Vercel deployment, GoDaddy DNS (`quarktutor.org`), Supabase, and Cloudflare R2:** Out of scope for this slice (none connected yet; Vercel & DNS cutover is the next slice on `docs/board.md`).
- **JS `getComputedStyle` inspection in the browser sandbox:** The browser tool sandbox does not support `page.evaluate`, so `#ffffff` / `#202122` / `#3366cc` and `/wall`'s `#f4f0e6` colors were verified directly from the served CSS module and inspected visual screenshots.

## What was done
1. **Stop 1 (read-only design & board update):**
   - Verified branch `phase-1-kernel`, checked `docs/board.md` (row at top of `next`, zero other rows in hand), checked deny list (`~/.claude/settings.json`), and wrote Stop 1 to `docs/reports/2026-12-07-website-framework.md`.
   - On Brandon's `"go"` (`08:21`), ran `git pull --rebase --autostash origin phase-1-kernel` (already up to date), moved `"Public mission & living research website framework"` to `building` in `docs/board.md`, and committed `docs/board.md`, `docs/decisions.md`, `docs/website-framework-slice.md`, and `docs/reports/2026-12-07-website-framework.md` explicitly by name (`8af05f3`).
2. **Production cloud-speech cost guard (`kernel/speech/cost-guard.ts`, `kernel/speech/google-cloud.ts`, `app/api/speech/*`, `.env.example`):**
   - Added pure guard helpers (`isLiveCloudSpeechAllowed`, `checkLiveCloudSpeechGuard`): local `dev`, `dev:ipad`, and test runs keep cloud speech enabled unchanged; in `NODE_ENV === "production"`, live paid calls are refused with HTTP `503` (`PUBLIC_CLOUD_SPEECH_PAUSED`) unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1` is set.
   - Updated `/api/speech/say` and `readCachedPhraseMp3` to check `.speech-cache/` read-only first so cached MP3s still serve at $0 (`X-Speech-Cache: HIT`) in production without touching read-only serverless filesystems.
   - Updated `/api/speech/hear` to enforce the guard immediately before reading body/calling Groq or Google Chirp 3, and updated `/api/speech/status` + `app/kernel-shell.tsx` so production previews hide cloud credential flags and show a calm plain-English fallback message while keeping on-device WebGPU Hold-to-Talk working.
   - Added 7 automated Vitest unit & route tests in `kernel/speech/cost-guard.test.ts`.
3. **Wonder Wall moved to `/wall` (`app/wall/page.tsx`, `app/kernel-shell.tsx`, `app/kernel.module.css`, `app/layout.tsx`):**
   - Moved `<KernelShell />` from `app/page.tsx` to `app/wall/page.tsx`, wrapped on its untouched `#f4f0e6` warm paper surface, preserving all 6 tiles (`Look · Wonder · Listen · World · Story · Boat`), `?lab=1` hidden inspector, and on-device WebGPU STT.
   - Added a subtle `← Quark Tutor` link on the wall overview header only; kept open Cartridges strictly to the single `Back to wall` button at top (Rule 7).
   - Updated `app/layout.tsx` metadata from `"Kernel & Voice Sandbox Spike"` to clean public `Quark Tutor` defaults and removed `maximumScale: 1, userScalable: false` from root `viewport`.
4. **Stop 2 (*First touch*) & Stop 2 chat revisions (`e50f610` → `e9e29cb`):**
   - Built initial `/`, `/research`, and `/wall`, verified locally in the browser, and paused at Stop 2.
   - Applied all four Stop 2 revisions requested by Brandon via the chat:
     1. **Wikipedia-clean public visual design (`app/site.module.css`, `app/layout.tsx`, `app/site-chrome.tsx`):** Replaced beige/forest-green blog styling on public pages (`/`, `/research`, `/research/[slug]`, `/beliefs`) with crisp `#ffffff` white background, `#202122` ink, `#eaecf0` / `#c8ccd1` / `#a2a9b1` structural borders, `#f8f9fa` panels, `#3366cc` link blue, and wider `1080px` layout while leaving `/wall` untouched. Added `docs/reports/**/*.png` to `.gitignore` and untracked all binary PNGs from git (`git ls-files "*.png"` is empty).
     2. **Home page `/` rewritten (`app/page.tsx`):** Opened with `"Welcome to Quark,"` / `"the open-source tutor anyone can train."` and positive framing (cognitive science + honoring parents' belief systems, MIT code + CC BY 4.0 curriculum), replaced *"The problem"* with *"1. The opportunity"*, and kept Sections 2 (*Kernel + Cartridges + Commons*), 3 (*Omakase lever*), and 4 (*Honest 80% / 20% contract*, including ~10–15% built today and the non-negotiable 20% off-screen).
     3. **`/research` flipped conclusions-first (`content/research/types.ts`, `content/research/concepts.ts`, `content/research/concepts.test.ts`, `app/research/page.tsx`, `app/research/[slug]/page.tsx`, `docs/06-research-foundation.md`):** Opened `/research` directly with Quark's **8 Core Design Principles**, backed by **8 individual, conclusions-first concept entries** (*Working Memory & Cognitive Load*, *Crystallized Intelligence*, *Automaticity*, *Reading Rope & Background Knowledge*, *Zone of Proximal Development*, *Worked Examples & Secondary Knowledge*, *Guarded Practice vs. AI Crutches*, *Spaced Retrieval & External Benchmarks*), each opening with `Conclusion:` and `Why it matters to Quark:` and linking 24 verified clickable outbound DOI / NBER / Google Scholar URLs, plus statically generated `/research/[slug]` pages and the 4-item Open Questions Queue.
     4. **Top-level `/beliefs` tab added (`app/beliefs/page.tsx`, `app/site-chrome.tsx`):** Updated primary nav to `Mission · Research · Beliefs · Wonder Wall · GitHub`; explained why hidden worldviews break trust in education, stated Founding Rule #1 (not a brainwashing engine), and documented all 6 parent-authority safeguards (Belief Quiz, timing & perspective choices, equal co-guardian say, unilateral one-tap blackballs, disagreements defaulting to parent-led at home, and guardian review before anything reaches a child).
5. **Close records & board export (on Brandon's `/wwc:release` at `12:36:45 -10:00`):**
   - Ran `git pull --rebase origin phase-1-kernel` (already up to date).
   - Updated `docs/as-built.md`, `docs/decisions.md`, `README.md` (status line + Core Architecture Documents entry for `docs/06-research-foundation.md`), and moved `"Public mission & living research website framework"` in `docs/board.md` from `building` to `on hold` (Waiting on: `the next release`, pending the release push to `main`).
   - Rebuilt untracked `Quark Tutor board.html` via `npm run docs:board`.
   - Hard boundaries maintained throughout: `../quark` (Quark v1) and `.env.local` were never touched; every `git add` named files explicitly; zero child names or secrets in any file.

## Code's checks

1. **Automated unit/route tests, typecheck & production build**
   - **Where:** Repo root (`phase-1-kernel`).
   - **Do:** Run `npm test`, `npm run typecheck`, and `npm run build`.
   - **See:** All Vitest suites green (`cost-guard.test.ts`, `concepts.test.ts`, plus existing Kernel/Wall tests), `0` TypeScript errors, all routes compiled cleanly.
   - **Pass:** `npm test` passed `6/6` files (`20/20` tests in `366 ms`); `npm run typecheck` passed (`0` errors); `npm run build` compiled in `501 ms` and built `17/17` static/SSG/dynamic routes (`/`, `/beliefs`, `/research`, all 8 `/research/[slug]` SSG pages, `/wall`, and `/api/speech/*`).

2. **Home page (`/`) copy, Wikipedia styling, navigation & zoomable viewport**
   - **Where:** `http://localhost:3000/` at `1280x900`.
   - **Do:** Open `/`, inspect `<meta name="viewport">`, nav tabs, welcome banner, Sections 1–4, CSS tokens, and console errors.
   - **See:** White `#ffffff` background, `#202122` ink, `#3366cc` links, viewport `width=device-width, initial-scale=1`, nav `Mission · Research · Beliefs · Wonder Wall · GitHub`, heading `"Welcome to Quark,"` / `"the open-source tutor anyone can train."`, positive lead, `"1. The opportunity"`, Sections 2–4 intact, `0` console/page errors.
   - **Pass:** Verified DOM readings and inspected local gitignored screenshots (`docs/reports/2026-12-07-website-framework/home.png`, `home-lower.png`); `0` errors.

3. **Conclusions-first `/research` index & `/research/[slug]` concept pages**
   - **Where:** `http://localhost:3000/research`, `/research/worked-examples-secondary-knowledge`, and `/research/guarded-practice-vs-ai-crutches`.
   - **Do:** Navigate to `/research`, verify 8 Core Design Principles table at top, all 8 concept entries opening with `Conclusion:` and `Why it matters to Quark:`, clickable outbound `https://` links, Open Questions Queue, and dedicated concept detail pages.
   - **See:** 8 principles at top, 8 concept entries below, verified outbound primary source links (`DOI` / `NBER` / `Google Scholar`), `0` console/page errors.
   - **Pass:** Verified 8 principles, 8 concepts, `24` clickable outbound primary source links (`21` DOI + `3` Google Scholar), `5` sources on `Worked Examples & Secondary Knowledge`, `4` sources on `Guarded Practice vs. AI Crutches`, `0` errors; inspected local gitignored screenshots (`research-principles.png`, `research-concepts.png`, `concept-worked-examples.png`).

4. **Beliefs & Parent Authority (`/beliefs`)**
   - **Where:** `http://localhost:3000/beliefs`.
   - **Do:** Click `Beliefs` in top navigation and verify heading, sections, Founding Rule #1 floor, 6 parent safeguards table, and console errors.
   - **See:** Crisp white Wikipedia styling, all 4 sections, Founding Rule #1 floor, all 6 safeguards present, `0` console/page errors.
   - **Pass:** Verified DOM readings and inspected local gitignored screenshot (`beliefs.png`); `0` errors.

5. **Wonder Wall (`/wall`) & open-Cartridge Rule 7 isolation**
   - **Where:** `http://localhost:3000/wall` (overview and open `Look` Cartridge).
   - **Do:** Click `Wonder Wall`, verify `#f4f0e6` warm paper background, 6 tiles, and `← Quark Tutor` overview link; click `Look` and inspect `<header>` and `<iframe>` inside the open Cartridge.
   - **See:** `#f4f0e6` untouched, 6 tiles + subtle `← Quark Tutor` on overview; inside open `Look` Cartridge, `<header>` has strictly `1` button (`Back to wall`), `0` links, `0` nav elements, `0` sibling tiles, `<iframe sandbox="allow-scripts" title="Look">`, and outer voice/answer controls below.
   - **Pass:** Verified exact DOM readings and visually confirmed open-Cartridge screenshot (`wall-overview.png`, `wall-open-cartridge.png`, local gitignored); `0` errors.

6. **Public repository hygiene, PNG untrack & board export**
   - **Where:** Git index, working tree, and `npm run docs:board`.
   - **Do:** Run `git ls-files "*.png"`, audit modified files for child names/secrets/`../quark` touches, and run `npm run docs:board`.
   - **See:** Zero tracked PNGs, zero child names or secrets, `../quark` untouched, board page rebuilt cleanly.
   - **Pass:** `git ls-files "*.png"` empty; `.gitignore` ignores `docs/reports/**/*.png`; `npm run docs:board` wrote `Quark Tutor board.html` (`198 KB, GTD shape`; `In hand 1 · Next 0 · Projects 6 · Waiting on 0 · Inbox 0 · Someday 1 · Side projects 0 · Live lately 1 · Bugs 0`).

## Brandon's look
- `"/wwc:release"` at *Your look*, `12:36` (`2026-12-07T12:36:07-10:00`): **checks 1 to 5 passed** (`/` home page, `/research` principles & conclusions-first layout, `/research/worked-examples-secondary-knowledge` & `/research/guarded-practice-vs-ai-crutches`, `/beliefs` parent authority, and `/wall` distraction-free preview).

## Found, not built
- `next dev` displays Next.js's small bottom-left `N` dev-mode indicator badge during local preview only (absent in `npm run build` / production) — nothing breaks for users.
- Eight binary verification PNGs were committed in Stop 2 checkpoint `e50f610` before Stop 2 chat feedback established keeping report PNGs local/gitignored, then untracked cleanly in `e9e29cb` with `docs/reports/**/*.png` added to `.gitignore` — `HEAD` tracks zero PNGs and nothing breaks for users; noted for the chat in case git history scrubbing is ever desired before public launch.

## Not done
- None. Every check in the brief and Stop 2 revision was completed.

## What is on live
- Public GitHub repository `https://github.com/quark-tutor/quark-tutor` (`PUBLIC`) currently has `main` at `9c191f6` (clean baseline).
- Working branch `phase-1-kernel` carries the closed website framework slice (`/`, `/research`, `/research/[slug]`, `/beliefs`, `/wall`, production cloud-speech cost guard, `docs/06-research-foundation.md`, and close records), ready to fast-forward to `main` on Brandon's release `"go"`.
- No Vercel deployment, GoDaddy DNS record, Supabase database, Cloudflare R2 bucket, or Quark v1 (`../quark`) file or database was touched.
