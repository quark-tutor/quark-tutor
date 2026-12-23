# As built

What exists in `quark-tutor` right now, newest first. Updated at every `/wwc:close` and `/wwc:release`.

---

## 22 December 2026: its own test database and R2 bucket, the migrations workflow, and the storage code to reach them (`phase-1-kernel`)

**Where it stands:** `phase-1-kernel` was released to `main` on 23 December 2026 at commit `6ec418e` (`6ec418e0b15a2fd092b2219c3e26e39ac8b97cf7`). `quark-tutor` has its own test database (`quark-tutor-test`, Supabase) and its own R2 bucket (`quark-tutor-test`), and the code to reach both. `0001_kernel_foundation.sql` was applied to the test database by GitHub Actions on 22 December 2026, and `npm run storage:smoke` proved Postgres, the grants, Row-Level Security and R2 end to end (23 of 23 checks). The push of `main` ran the workflow's live job for the first time (run `51366209109`, success): the tests and the typecheck, then the warning that nothing was applied, because no live database exists. `npm test` passes (`11/11` files, `68/68` tests), `npm run typecheck` has `0` errors, and `npm run build` is clean (`19/19` pages). Nothing on screen changed: no page reads the database or the bucket yet, and Vercel holds no Supabase or R2 variable. No live database or live bucket exists, and `../quark` (v1 live) and both of its databases are untouched. Next in *The Wonder Wall & Tutor Kernel*: *Live multi-provider answer judge, hints-never-answers & turn persistence*.

### What exists outside the repository (set up by Brandon and the chat, 22 Dec 2026)
- **Supabase:** project `quark-tutor-test`, in its own Free organization (`us-west-2`), separate from Quark v1's. It holds the 22 tables and 13 month partitions of `0001`, and no rows.
- **GitHub:** the repository secret `SUPABASE_DB_URL_TEST`, and the environment `supabase-live`, which only `main` may use and which holds no secret.
- **Cloudflare R2:** bucket `quark-tutor-test`, with a public development URL. It is empty.
- **This computer:** an untracked env file holds the test target's variables; `.env.example` lists all of them.

### What was added on `phase-1-kernel` (22 Dec 2026)
- **Migrations workflow (`.github/workflows/migrations.yml`, the *Migrations* line in `CLAUDE.md`):** a push of a `phase-*` branch that changes `supabase/migrations` applies it to `quark-tutor-test`, after the tests pass on GitHub. A push of `main` runs the live job, which today runs the tests and ends with a warning, because `SUPABASE_DB_URL_LIVE` is not set.
- **Schema (`supabase/migrations/0001_kernel_foundation.sql`, `docs/02-kernel-cartridge-contract.md` Section 2):**
  - `domains text[]` on skills, Cartridges and units, and `subject_tags text[]` on units, each with a GIN index.
  - `cartridges.kind` (`exploration | practice | course | benchmark`). Only an `exploration` Cartridge or unit may name no skill: a table check on Cartridges, and the `enforce_curriculum_unit_skill_keys()` trigger on units.
  - `children.omakase_tier` (`appetizer | focused | full`), `learning_events.mode` (`explore | teach | practice | check | benchmark`), `skill_states.place` (`not_yet | practicing | checked | verified`).
  - 13 month partitions of `learning_events`, `2026_12` through `2027_12`.
- **Who can reach a table (the same two files):** Row-Level Security is on all 22 tables and the 13 partitions, with read-only policies. The grants are explicit: `anon` (a bare publishable key) holds nothing, `authenticated` (a signed-in guardian) holds `select` only, and `service_role` (the server's secret key) reads and writes. The migration fails itself if a `public` table lacks Row-Level Security or a client role holds more than that.
- **Target guard (`kernel/env/target.ts`):** prints `Target: test (<host>)` or `Target: LIVE (<host>)` and refuses to continue when the env file and `QUARK_TARGET` disagree. `scrubSecrets` removes keys and connection strings from error text.
- **Supabase server clients (`kernel/db/supabase.ts`):** `createPublishableSupabaseClient()` and `createServiceSupabaseClient()`, server-only. They name a missing variable only when called, so a build with no variables stays clean.
- **R2 client (`kernel/storage/r2.ts`):** a dependency-free Signature Version 4 client (`node:crypto` and `fetch`): `putR2Object`, `getR2Object`, `headR2Object`, `deleteR2Object`, `publicR2Url`.
- **Smoke (`scripts/storage-smoke.mts`, `npm run storage:smoke`):** 23 checks against the test database and bucket, leaving nothing behind. `storage:smoke:live` is defined and has never been run.
- **Tests:** 37 new (`kernel/env/target.test.ts` 16, `kernel/db/supabase.test.ts` 4, `kernel/storage/r2.test.ts` 17).

### What is NOT built yet
- No page reads or writes the database or the bucket: the judge and the database-backed `/wall` are the next two slices on `docs/board.md`.
- No live Supabase project and no live R2 bucket.

---

## 21 December 2026: `https://quarktutor.org` is live, with its canonical address, `robots.txt`, sitemap, and duplicate-index guard (`phase-1-kernel`)

**Where it stands:** the public site is live at **[https://quarktutor.org](https://quarktutor.org)**, deployed by Vercel from `main`. `phase-1-kernel` was released to `main` on 21 December 2026 at commit `430c5f6` (`430c5f6d21cb6e527b7526875f6de4c20b489ec4`), and the canonical address, `robots.txt`, sitemap and `vercel.app` guard below were checked on the live site after the push. `npm test` passes (`8/8` files, `31/31` tests), `npm run typecheck` has `0` errors, and `npm run build` is clean. No Supabase project or R2 bucket is connected yet, and `../quark` (v1 live) is untouched. This is the third and last slice of *The public website (quarktutor.org)*; the board has no slice at *next*.

### What is on the internet (set up by Brandon, 21 Dec 2026; checked the same day)
- **Hosting:** Vercel (Hobby plan) builds and publishes every push to `main` automatically, and builds a preview, behind Vercel's sign-in, for every push to another branch. It holds no secret environment variables.
- **Domains:** `quarktutor.org` (bare apex) is the site. `www.quarktutor.org`, `quark-tutor.org`, `www.quark-tutor.org`, `quark-ai.org` and `www.quark-ai.org` answer `301` to it over HTTPS and keep the page path.
- **Cost guard in production:** `/api/speech/status` reports `cloudSpeechAllowed: false`. The 42 baked clips play at `$0`, byte-identical to `public/wall-audio/`; an unbaked phrase and `/api/speech/hear` answer `503` (`PUBLIC_CLOUD_SPEECH_PAUSED`).

### What was added on `phase-1-kernel` (21 Dec 2026)
- **One canonical address (`app/site-url.ts`, `app/layout.tsx`, the five public pages):** `SITE_URL` feeds `metadataBase`, the sitemap and `robots.txt`. Each public page names its own canonical path, and the layout carries only the OpenGraph defaults (`siteName`, `type`), so a page can never inherit another page's address.
- **`/robots.txt` and `/sitemap.xml` (`app/robots.ts`, `app/sitemap.ts`):** crawling is allowed except `/api/`; the sitemap lists 12 pages, with the 8 research pages read from `RESEARCH_CONCEPTS`.
- **Duplicate-index guard (`next.config.ts`):** `X-Robots-Tag: noindex` is sent only when the host is a `*.vercel.app` address.
- **Tests (`app/site-metadata.test.ts`):** 6 tests cover all of the above.
- **Repository:** the GitHub homepage link is `https://quarktutor.org`, and `.claude/settings.json` (turns on the `wwc` plugin) is tracked.

---

## 8 December 2026: Wonder Wall preview showcase — real public-domain images, same-origin CSP, and pre-baked static `Sulafat` voice (`phase-1-kernel`)

**Where it stands:** `phase-1-kernel` was released to `main` on 8 December 2026 at commit `b1d908f` (`b1d908fb2cae2424ece5913ae72e36564ca79df6`) on public repository `https://github.com/quark-tutor/quark-tutor`. `/wall` now showcases six clean-English tiles (`Look · Wonder · Listen · World · Story · Boat`) with six curated public-domain / CC0 WebP artworks and photographs (`public/wall-media/`, `959 KB`), strict null-origin `<iframe sandbox="allow-scripts">` single-origin `img-src` CSP (`connect-src 'none'`), `42` pre-baked static `en-US-Chirp3-HD-Sulafat` MP3 files (`public/wall-audio/`, `2,437.9 KB`) served with HTTP `200`/`206` byte-range support and `X-Speech-Cache: HIT` at `$0` runtime cost in production, calm unhighlighted printed-page playback, a widened `1200px` shell with `520px` default artwork, click-to-zoom, `ResizeObserver`-driven `cartridge:resize` auto-sizing, plain-English `Listen` Layer 2 with audible clash comparison, and a forgiving `$0` word-rule matcher (`npm test` `7/7` files / `25/25` tests, `npm run typecheck` `0` errors, `npm run build` `17/17` routes, zero tracked PNGs). **No Vercel deployment, GoDaddy DNS cutover, Supabase project, or R2 bucket connected yet**, and **`../quark` (v1 live) completely untouched**. Next up: *Live Vercel deployment & domain redirects (`quarktutor.org`)*.

### What was added on `phase-1-kernel` (7–8 Dec 2026)
- **Public-domain / CC0 Wonder Wall media (`public/wall-media/`, `cartridges/wall-cartridges.ts`):**
  - `Look`: Raphael's *The School of Athens* (`look-school-of-athens.webp`, Public Domain) + related branch to Hokusai's *Under the Wave off Kanagawa* (`look-great-wave.webp`, Met Museum Open Access CC0 1.0).
  - `Wonder`: NASA's *James Webb Space Telescope* 18-segment folding gold primary mirror (`wonder-jwst-mirror.webp`, NASA Public Domain; replaces the Hawaiian lava card).
  - `Listen`: Cropped wide landscape close-up of J.S. Bach's autograph puzzle-canon manuscript *Verschiedene Canones* BWV 1087 (`listen-bach-canon.webp`, `1280×628`, Public Domain), paired with WebAudio `Play Two-Voice Round` and plain-English Layer 2 `Play a Clashing Tune` audible comparison.
  - `World`: Roman *Pont du Gard* aqueduct (`world-pont-du-gard.webp`, CC0 1.0, southern France).
  - `Story`: Aesop's *The Crow and the Pitcher* paired with Milo Winter's 1919 watercolor (`story-crow-pitcher.webp`, Public Domain) and `Pitcher` / `Brink` vocabulary chips.
  - `Boat`: Clean-English Harbor Market (`3s & 4s`) with *Cedar Timber* (`$3`, `2–6` crates) and *Woven Rope* (`$4`, `2–5` crates) using wallet-independent spoken prompts.
- **Null-origin sandbox CSP & auto-sizing bridge (`kernel/bridge/protocol.ts`, `cartridges/wall-cartridges.ts`, `app/kernel-shell.tsx`, `app/kernel.module.css`):**
  - Keeps `<iframe sandbox="allow-scripts">` null-origin (`allow-same-origin` never added) and `connect-src 'none'`; injects only validated `window.location.origin` into `img-src ${origin} data:;` (`injectMediaOriginCsp`) and validates `mediaOrigin` inside `assertPrivacySafeBoot`.
  - Adds `cartridge:resize` validated in `isCartridgeMessage` with `ResizeObserver` on `.card` so every tile auto-sizes smoothly (growing on click-to-zoom and shrinking back cleanly, with no trapped inner scrollbar), widens `.shell` to `1200px`, enlarges default artwork to `max-height: 520px`, hides redundant clue status banners, keeps open Cartridges to `Back to wall` alone (Rule 7), and keeps the Hawaiian IPA toggle inside `?lab=1` only.
- **Pre-baked `$0` production `Sulafat` voice & forgiving `$0` matcher (`scripts/build-wall-audio.mts`, `public/wall-audio/`, `kernel/speech/google-cloud.ts`, `app/api/speech/say/route.ts`, `next.config.ts`, `kernel/bridge/protocol.ts`):**
  - Repeatable `npm run wall:audio` synthesizes missing clips and prunes orphans (`42` static MP3s covering every `card.read`, `card.hint.*`, and `Boat` slider prompt); `readCachedPhraseMp3` checks `public/wall-audio/` before `.speech-cache/` and `next.config.ts` traces `./public/wall-audio/*.mp3` into `/api/speech/say`.
  - `/api/speech/say` serves `Accept-Ranges: bytes`, `Content-Length`, and HTTP `206 Partial Content` byte ranges; yellow Read-Along highlighting was removed so card text stays calm like a printed page during `Sulafat` playback.
  - Upgraded `judgeByWordRule` with contraction expansion, filler stop-word filtering (preserving negations), and light stemming paired with concise concept groups across all 11 Inquiry layers (`cartridges/wall-showcase.test.ts`).

---

## 7 December 2026: Public mission, conclusions-first `/research`, `/beliefs`, `/wall`, and production cloud-speech cost guard (`phase-1-kernel`)

**Where it stands:** `phase-1-kernel` was released to `main` on 7 December 2026 at commit `b019812` (`b019812f8f79d0e59061e871d8f88cfc53ece792`) on public repository `https://github.com/quark-tutor/quark-tutor`, carrying the public website framework (`/`, `/research`, `/research/[slug]`, `/beliefs`, `/wall`), mirrored research foundation (`docs/06-research-foundation.md`), and production cloud-speech billing guard (`kernel/speech/cost-guard.ts`), with `npm test` (`6/6` files, `20/20` tests), `npm run typecheck` (`0` errors), and `npm run build` (`17/17` routes) passing and zero tracked binary PNGs (`docs/reports/**/*.png` gitignored). **No Vercel deployment, GoDaddy DNS cutover, Supabase project, or R2 bucket connected yet**, and **`../quark` (v1 live) completely untouched**. Next up: *Live Vercel deployment & domain redirects (`quarktutor.org`)*.

### What was added on `phase-1-kernel` (7 Dec 2026)
- **Public website in crisp Wikipedia-clean styling (`app/page.tsx`, `app/site.module.css`, `app/site-chrome.tsx`, `app/layout.tsx`):**
  - Pure `#ffffff` white background, `#202122` ink, `#eaecf0` / `#c8ccd1` / `#a2a9b1` borders, `#f8f9fa` info panels, `#3366cc` link blue, and top nav `Mission · Research · Beliefs · Wonder Wall · GitHub`.
  - Root `viewport` omits `maximumScale: 1` and `userScalable: false` so mobile/tablet visitors can pinch-to-zoom on reading pages.
  - Home page (`/`): `"Welcome to Quark, the open-source tutor anyone can train."` positive mission framing (MIT code + CC BY 4.0 curriculum), *1. The opportunity*, *2. Trusted Kernel + Sandboxed Cartridges + Open Commons*, *3. The Omakase lever* (*Appetizer ~10–15%*, *Focused ~25–40%*, *Full Omakase up to ~80%*), and *4. The honest 80% / 20% contract* (~10–15% built today vs. ~80% goal vs. 20% non-negotiable off-screen).
- **Conclusions-first living `/research` framework (`content/research/`, `app/research/`, `docs/06-research-foundation.md`):**
  - Opens with Quark's **8 Core Design Principles** (*1. Minimalist kid screens* through *8. Respect the 80% / 20% off-screen split*), linking directly to **8 individual, conclusions-first concept entries** (*Working Memory & Cognitive Load*, *Crystallized Intelligence*, *Automaticity*, *Reading Rope & Background Knowledge*, *Zone of Proximal Development*, *Worked Examples & Secondary Knowledge*, *Guarded Practice vs. AI Crutches*, *Spaced Retrieval & External Benchmarks*), each starting with `Conclusion:` and `Why it matters to Quark:` plus 24 verified clickable outbound DOI / NBER / Google Scholar links, statically generated `/research/[slug]` pages, and a 4-item Open Questions Queue.
- **Top-level `/beliefs` page (`app/beliefs/page.tsx`):**
  - Explains why hidden worldviews break trust in education, states Quark's non-negotiable anti-brainwashing floor (Founding Rule #1), and documents the 6 parent-authority safeguards (Belief Quiz, timing & perspective choices, equal co-guardian say, unilateral one-tap blackballs, disagreements defaulting to parent-led at home, and guardian review before anything reaches a child).
- **Wonder Wall moved to `/wall` (`app/wall/page.tsx`, `app/kernel-shell.tsx`):**
  - Preserves the untouched `#f4f0e6` kid screen, all 6 tiles (`Look · Wonder · Listen · World · Story · Boat`), `?lab=1` inspector, and on-device WebGPU STT; adds a subtle `← Quark Tutor` link on the wall overview header only while keeping open Cartridges strictly to `Back to wall` alone at top (Rule 7).
- **Production cloud-speech cost guard (`kernel/speech/cost-guard.ts`, `app/api/speech/*`, `kernel/speech/google-cloud.ts`):**
  - In `NODE_ENV === "production"`, uncached `/api/speech/say` and all `/api/speech/hear` requests return HTTP `503` (`PUBLIC_CLOUD_SPEECH_PAUSED`) unless `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1` is explicitly set; already-cached MP3s still serve at $0 (`X-Speech-Cache: HIT`), and local `dev` / `dev:ipad` stays unchanged. Covered by `7` Vitest unit/route tests (`kernel/speech/cost-guard.test.ts`).

---

## 6 December 2026: Clean public baseline (`github.com/quark-tutor/quark-tutor`) and `phase-1-kernel`

**Where it stands:** `phase-1-kernel` was released to `main` on 6 December 2026 at commit `9c191f6` (`9c191f6f915cc4e44270100bd25c98bc414f1221`) on public repository `https://github.com/quark-tutor/quark-tutor` (clean 43-file baseline plus WWC close records; unused spike scratch files `cartridges/demo-cartridges.ts` and `scripts/speech-smoke.mts` removed; `npm test`, `npm run typecheck`, and `npm run build` passing; zero secrets, caches, certificates, or child names tracked). **No Supabase project or R2 bucket connected yet**, and **`../quark` (v1 live) completely untouched**. Next up: *Test/live Supabase & Cloudflare R2 storage plumbing*.

### What runs locally today (`npm run dev` / `npm run dev:ipad`)
- **Architecture & schema specs (`docs/01`–`05`, `supabase/migrations/0001_kernel_foundation.sql`):**
  - Full 6-point fixed Kernel + Cartridge Postgres schema with monthly-partitioned `learning_events` and per-family Row-Level Security written on disk (not yet pushed to any database).
- **Kernel ↔ Cartridge sandbox bridge (`kernel/bridge/protocol.ts`, `protocol.test.ts`):**
  - Null-origin `<iframe sandbox="allow-scripts">` with `CSP: connect-src 'none'`.
  - Typed `postMessage` handshake (`cartridge:hello` → `kernel:boot` → `cartridge:ready`, `cartridge:judge`, `cartridge:commitTurn`), 64 KB state cap, optimistic `revision` check, child-PII payload guard, telemetry sanitizer, and rushing detector.
- **Voice & pronunciation pipeline (`kernel/speech/`, `app/api/speech/*`):**
  - **TTS:** Google Cloud Chirp 3 HD (`Sulafat` voice) with local content-addressed `.speech-cache/` MP3 caching, number comma-stripping (`3,400` → `3400`), ʻŌlelo Hawaiʻi IPA `<phoneme>` SSML substitutions, single-MP3 gesture-safe iPad playback with phrase-by-phrase Read-Along highlighting, and a server-enforced speakable text allowlist derived from registered Cartridges.
  - **STT:** On-Device WebGPU/WASM worker (`Moonshine Base` and `Whisper Base`) verified on desktop and iPad Safari over HTTPS (`scripts/dev-ipad.mts` on port `3010`), plus optional Chirp 3 and Groq Whisper Large V3 Turbo cloud comparison adapters with zero answer-key biasing.
- **Wonder Wall Cartridges & planner (`cartridges/wall-cartridges.ts`, `kernel/planner/wall-composer.ts`):**
  - Six single-word Wonder Wall tiles: `Look`, `Wonder`, `Listen` (WebAudio round synthesizer), `World` (inline Tahiti–Hawaiʻi SVG map), `Story` (Aesop fable + vocabulary chips), and `Boat` (trading boat multiplication).
  - Daily tile rotation, cross-cartridge subject deduplication, and the avoidance doorstep rule (`>= 3` skipped days sets `lowerDoorstep: true` and leans toward the child's strongest Lens, never mandating).
  - Distraction-free kid view: only `Back to wall` at the top and the voice/answer bar at the bottom while a Cartridge is open; engineering lab hidden unless `?lab=1` is passed.
- **Automated checks:** `npm test` passes (`4` test files, `10/10` tests); `npm run typecheck` passes (`0` errors); `npm run build` passes cleanly (`6/6` static/dynamic routes).

### What is NOT built yet (on `docs/board.md`)
- Test & live Supabase projects and Cloudflare R2 media cache (next slice: *Test/live Supabase & Cloudflare R2 storage plumbing*).
- Guardian sign-in, co-guardian values/blackball gate, 6-digit iPad pairing, and shorter weekly parent review.
- Real multi-provider LLM answer judge and database-backed Commons curriculum + authoring loop.
- Read-only Quark v1 → Quark Tutor family importer, shadow week, and zero-downtime family changeover.
