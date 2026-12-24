# As built

What exists in `quark-tutor` right now, newest first. Updated at every `/wwc:close` and `/wwc:release`.

---

## 23 December 2026: the wall from the database, the Commons catalog, and read-aloud clips in R2 (`phase-1-kernel`)

**Where it stands:** `phase-1-kernel` was released to `main` on 23 December 2026 at commit `403e7e8` (`403e7e848425bfbf2379ec1aa080b21977697793`), and `https://quarktutor.org` serves it. A paired screen draws its daily wall from `quark-tutor-test`: ten approved units, tiles that rotate each day, one subject to a week, and nothing a guardian has turned off or blackballed. Read-aloud clips are kept in Cloudflare R2, so each is synthesized once and streamed after that. A screen with no paired device still gets the six showcase cards at `$0`, with no database call. `npm run wall:smoke` proved it against the real test database and R2 (18 of 18 checks). `npm test` passes (`19/19` files, `225/225` tests), `npm run typecheck` has `0` errors, and `npm run build` is clean (`23/23` pages). No migration was added, the 42 baked clips are unchanged, Vercel still holds no secret, no live database exists, and `../quark` (v1 live) and both of its databases are untouched. This was the last of the four slices of *The Wonder Wall & Tutor Kernel*, which is now live.

### What exists outside the repository (23 Dec 2026)
- **Supabase (`quark-tutor-test`):** the catalog stays there: 11 skills, 6 approved Cartridges, 10 approved units and 65 `content_items` audio rows. `spend_ledger` holds the seed's 32 text-to-speech lines (`$0.1712` at list price) beside the judge job's 55 lines. No family, child or device row is left.
- **Cloudflare R2 (`quark-tutor-test`):** 65 clips under `speech/sulafat/`.

### What was added on `phase-1-kernel` (23 Dec 2026)
- **Commons catalog (`cartridges/wall-catalog.ts`):** the 11 skills, the 6 Wonder Wall Cartridges and 10 units, two for each Inquiry Cartridge: the five showcase cards, and `look-athens-two-hands`, `wonder-two-hulls`, `listen-four-notes`, `world-hokulea-wayfinding` and `story-aesop-tortoise-hare`. Every layer has a `rubric` for the judge. The two canoe cards draw their diagrams as inline SVG. `inquiryUnitProblem()` refuses a unit that cannot be taught.
- **Cartridges read their unit from the boot (`cartridges/wall-cartridges.ts`):** an Inquiry Cartridge shows `assignment`'s unit, or its built-in showcase card when it is given none, and starts afresh when the saved state belongs to another unit. Boat takes its goods from `settings.goods` (`{ id, price, maxCrates? }`, from timber, rope, jars and salt), so a family can set the 5s and 6s.
- **Governance (`kernel/planner/governance.ts`):** one set of questions, asked by the wall and by every boot. A Cartridge must be approved. The child's `family_cartridges` row wins over the household's; `enabled = false` or `slots_per_day = 0` turns it off. With no row, the six Wonder Wall tiles are on and any other Cartridge is off. An unlifted blackball stops the Cartridge, topic or value point it names; topics match by whole words, without accents.
- **Daily wall (`kernel/planner/wall-loader.ts`, `wall-composer.ts`, `GET /api/kernel/wall`):** uses today's `assignments`, and for an empty slot picks an approved unit the child has not finished, near their reading band, sharing no subject tag with another tile that week, and touching no value point. It saves that pick as a `live`, `passed` assignment with no guardian tap. A unit that touches a value point appears only through an assignment that has already passed.
  - An unopened unit comes back on a later day; a finished one is not repeated.
  - After 3 active days without a tile, that tile alone opens with its shorter passage and leads with the lens the child goes deeper on most. Nothing is locked.
  - The reply holds tile words and order only, and names no one.
- **Boot and turns (`kernel/turns/persist.ts`):** a boot is refused with `403` or `404` for what the wall would not show. A turn records its `assignment_id`; a `right` or a hand-off marks the assignment `done`.
- **Kernel shell (`app/kernel-shell.tsx`):** draws the server's wall on the device's real date. A paired screen that cannot reach the server says so calmly and never falls back to the showcase cards.
- **Read-aloud (`kernel/speech/clip-cache.ts`, `commons-allowlist.ts`, `/api/speech/say`):** looks in `public/wall-audio/`, then `.speech-cache/`, then R2 (`speech/sulafat/<hash>.mp3`), and names the place in `X-Speech-Cache-Source`. Whole clips and byte ranges (`206`) both work. Only a paired device or local development can cause a new clip, which is kept in R2, listed in `content_items` and written to `spend_ledger`. Text that no approved unit, showcase card or Boat trade holds gets `404`.
- **`npm run wall:seed`:** puts the catalog and its clips in place and costs `$0` when nothing changed. It stops itself before `$0.25` of text-to-speech. `wall:seed:live` is defined and has never been run.
- **`npm run wall:smoke`:** 18 checks in about 17 seconds, under `$0.01`, leaving nothing behind. `--pair-only` and `--cleanup-only` set up and remove a hand-paired screen. `wall:smoke:live` is defined and has never been run.
- **Tests:** 62 new, in four new files (`governance`, `wall-loader`, `wall-catalog`, `clip-cache`) and the existing ones, over one shared in-memory database (`kernel/testing/fake-db.ts`).

### What is NOT built yet
- No pairing screen: no real device can be paired, so no real child sees a database unit yet.
- No guardian screen: no "Looks good" tap, lineup or blackball can be set except by hand in the database.
- `values_points` is empty, and no one but the builder has read the five new cards; the Cartridges' `reviewed_at` is empty for that reason.
- Two units a tile: a child who finishes both loses that tile until more are written.
- `slots_per_day` above 1 shows one tile. Avoidance is not reported to a parent anywhere.
- No live Supabase project and no live R2 bucket.

---

## 23 December 2026: the live answer judge, the calm rushing stop, and turn persistence for a paired device (`phase-1-kernel`)

**Where it stands:** `phase-1-kernel` was released to `main` on 23 December 2026 at commit `b54e72d` (`b54e72d1ffe40c31e2d67be5d5a0757c7367bf9f`), and `https://quarktutor.org` serves it. An answer on `/wall` is judged by a real model (Anthropic first, Gemini as its backup, the word rule last) inside 3 seconds, and the Cartridge shows one of five lines written in advance for the verdict; nothing a model writes reaches a child. Rushing ends the session calmly. A paired device boots each Cartridge from its saved state and saves its turns to `quark-tutor-test`; a screen with no paired device keeps turns in the page's memory and, in production, is judged by the word rule at `$0`. `npm run judge:smoke` proved it against the real Anthropic API, the real Gemini API and the test database (37 of 37 checks). `npm test` passes (`15/15` files, `163/163` tests), `npm run typecheck` has `0` errors, and `npm run build` is clean (`22/22` pages). No migration was added, the 42 baked clips are unchanged, Vercel still holds no secret, no live database exists, and `../quark` (v1 live) and both of its databases are untouched. Next in *The Wonder Wall & Tutor Kernel*: *Database-backed Wonder Wall & Boat + R2 Sulafat audio cache*.

### What exists outside the repository (23 Dec 2026)
- **This computer:** the untracked env file now also holds `ANTHROPIC_API_KEY` and `GEMINI_API_KEY` (saved by Brandon before the job). With them set, `npm run dev` makes a paid judge call of about `$0.0002` for every answer typed on `/wall`.
- **Supabase (`quark-tutor-test`):** `spend_ledger` holds 55 judge lines (`$0.011282` in all, no family and no device) from the job's browser checks on the local dev server. Every other table is empty; `cartridges` and `skills` hold no row.

### What was added on `phase-1-kernel` (23 Dec 2026)
- **Model adapter (`kernel/model/adapter.ts`, `kernel/model/prices.ts`):** `completeJson()` asks Anthropic (`POST /v1/messages`, structured output by JSON schema, `effort: "low"`, API version `2026-10-21`) and Google Gemini (`generateContent` with `responseJsonSchema`, `thinkingLevel: "LOW"`) through the built-in `fetch`, with no SDK.
  - A timeout per call, by `AbortSignal`. In `auto` mode Anthropic is first and Gemini is its backup: a call that errors, times out, refuses or cannot be read is tried on the backup while 900 ms of the budget remain, and a provider with a backup behind it is cut off 1,000 ms before the budget ends.
  - Every call reports `provider`, `model`, `inputTokens`, `outputTokens` and `costUsd`. Prices are the list prices read on 23 December 2026: `claude-haiku-5-5` `$0.10` / `$0.50` per million tokens, `gemini-3.5-flash-lite` `$0.30` / `$2.50`, `gemini-3.1-flash-lite` `$0.25` / `$1.50`. A model with no price is refused.
  - `QUARK_JUDGE_PROVIDER` (`auto`, `anthropic`, `gemini`), `QUARK_JUDGE_MODEL_ANTHROPIC` and `QUARK_JUDGE_MODEL_GEMINI` are in `.env.example`. Naming one provider uses it alone, with no failover.
- **Answer judge (`kernel/judge/`, `POST /api/kernel/judge`):** the fair-teacher rubric from Quark v1, returning `{ reason, verdict }` with `right | close | hint | not_yet | not_a_guess`.
  - A blank or a plain "I don't know" is settled by rule with no model call. `hint` with no clue showing becomes `not_yet`. After `JUDGE_BUDGET_MS = 3_000` the word rule judges, with `fallbackUsed: true`.
  - The route replies with exactly `{ verdict, fallbackUsed, source }`. The reasoning stays on the server and is not stored. Only six fields of a request are read.
  - **Cost guard (`kernel/judge/cost-guard.ts`):** a paired device may always use the live judge; with none, it is on in local development and paused in `NODE_ENV === "production"` unless `QUARK_ALLOW_PUBLIC_CLOUD_JUDGE=1`.
  - Each model call that used tokens is one line in `spend_ledger` (`kind: 'judge'`), with the family and device when paired. A ledger failure never fails a turn.
- **Wire protocol (`kernel/bridge/protocol.ts`, `docs/02-kernel-cartridge-contract.md` Section 3):** `TurnMode` is `explore | teach | practice | check | benchmark` and a skill's `place` is `not_yet | practicing | checked | verified`, as in `0001`. `cartridge:judge` may carry `cardText` and `rubric`. `turnCommitProblem()` and the rushing tally are shared by the preview and the server.
- **Cartridges (`cartridges/wall-cartridges.ts`):** Inquiry tiles send the passage the child read, log their turns as `explore`, and judge one answer at a time. A turn is timed from the question being shown to the child's answer. Boat stays `practice`. The five verdict lines:
  - `not_a_guess`: "Have a guess first. Any honest try is fine." No turn is saved and no clue is used.
  - `right`: "That's it! You can move on cleanly, or go deeper below if you're curious."
  - `hint`: "Good thinking. Now, the question:" followed by the question. No clue is used.
  - `close` with a clue left: "You're close." beside the newly opened clue. `not_yet` with a clue left: the next clue, and no word about the miss.
  - `close` or `not_yet` with every clue used: "This one is for a person:" and the card's hand-off.
- **Kernel shell (`app/kernel-shell.tsx`):** asks `/api/kernel/judge`, and judges by the word rule in the browser if the server cannot be reached. While an answer is with the judge the submit button reads "One moment…". The last judge source shows only in the `?lab=1` inspector.
  - Two rushed answers: "Take your time and think it through before answering." Four: audio stops, the Cartridge closes, and the wall is paused with "That's a good place to pause for now. Come back when you're ready to take your time." until the page is loaded again.
  - A paired screen boots each Cartridge from the server and saves each turn through it, ends its session as `done_today` when every tile on the wall is finished, and as `child_left` when the page is left.
- **Persistence (`kernel/turns/persist.ts`, `/api/kernel/session`, `/api/kernel/turn`):**
  - **Device authentication:** a token in `Authorization: Bearer` or the `quark_device` cookie, matched by its SHA-256 hash to a device that is not revoked. The cookie is not accepted on a request another site caused. No token means no database call.
  - **Boot:** starts or resumes the device's session for the day and returns the Cartridge's `state` and `revision`, the child's skills, and `childSeed` / `familySeed` as `HMAC-SHA256(seed, cartridgeId)`. An unpaired screen gets `{ paired: false }` with HTTP 200. A Cartridge with no row in `cartridges` gets `404`, and the shell runs that tile as a preview.
  - **Turn commit:** `401` unpaired, `400` for a turn the contract does not allow, `409` on a stale revision or an ended session. The state is saved by a compare-and-swap on `revision`, then the turn's row in `learning_events` with its `rushed` flag (the state is put back if that fails), then the skill ladder and the review queue. Four rushed turns in a session close it as `rushing`. It is not one database transaction: that needs a database function, and this job added no migration.
  - **Skill ladder:** `not_yet` to `practicing` on an explore or practice turn, to `checked` on a check passed with no clue, to `verified` on such a check while its review is due. The review queue is a plain interval ladder (the next day, then 2.5 times longer on each pass, halved on a lapse), not FSRS.
- **Smoke (`scripts/judge-smoke.mts`, `npm run judge:smoke`):** 37 checks against both providers and the test database, about `$0.006` a run with a `$0.05` cap, leaving nothing behind. `--http=<origin>` runs the routes of a running production server; `--pair-only`, `--cleanup-only` and `--ledger` set up, remove and add up a hand-paired screen without calling a model. `judge:smoke:live` is defined and has never been run.
- **Tests:** 95 new (`kernel/model/adapter.test.ts` 23, `kernel/judge/judge.test.ts` 25, `kernel/turns/persist.test.ts` 33, `cartridges/wall-verdicts.test.ts` 14).

### What is NOT built yet
- No pairing screen: no real device can be paired, so nothing a real child does is saved yet.
- No showcase Cartridge has a row in `cartridges`, so a paired screen would save nothing for them; the database-backed wall is the next slice.
- The session boot does not check a Cartridge's status, the family's lineup, blackballs or approvals; that is the policy gate's.
- The judge's reasoning is not stored anywhere a guardian can read, and a paired device has no spend limit.
- No live Supabase project and no live R2 bucket.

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
