# Brief: database-backed Wonder Wall & Boat + Cloudflare R2 Sulafat audio cache

**Phase 1 work on `phase-1-kernel`.** Drafted 23 December 2026 in the chat. Board row: "Database-backed Wonder Wall & Boat + R2 Sulafat audio cache", at *next*, under the project *The Wonder Wall & Tutor Kernel* (the 4th and final slice of that project). `docs/board.md`, `docs/decisions.md`, and this brief carry uncommitted chat updates on `phase-1-kernel`: at job start Code pulls/rebases with `--autostash` and commits them with the row moved to *building*.

**Status: ready.**

**Size:** a slice. Adds no database schema migration (proving our Fixed 6-Point Contract in `0001_kernel_foundation.sql`), keeps unpaired public visitors on `https://quarktutor.org/wall` at \$0 with zero Vercel secrets, and touches nothing in `../quark`.

## Read first

- `CLAUDE.md`, `README.md`, `docs/as-built.md`, `docs/decisions.md`, `docs/bugs.md`, `docs/02-kernel-cartridge-contract.md`, `docs/05-wonder-wall-cartridges.md`, `supabase/migrations/0001_kernel_foundation.sql`, `cartridges/wall-cartridges.ts`, `kernel/planner/wall-composer.ts`, `kernel/turns/persist.ts`, `kernel/speech/google-cloud.ts`, `kernel/speech/allowlist.ts`, `kernel/speech/cost-guard.ts`, `kernel/storage/r2.ts`, `app/api/speech/say/route.ts`, `app/api/kernel/session/route.ts`, and `app/kernel-shell.tsx`.

## Before the job (already in place)

1. `quark-tutor-test` Supabase project (`0001_kernel_foundation.sql` applied), Cloudflare R2 bucket `quark-tutor-test` (Read & Write token + `r2.dev` public URL), Google Cloud `Sulafat` TTS credentials, `ANTHROPIC_API_KEY`, and `GEMINI_API_KEY` are all configured locally (untracked). Zero additional dashboard or secret setup is needed.

## Why

Right now the Kernel can judge answers across two LLM providers and persist turns for a paired device, **but**:
1. `quark-tutor-test` holds zero `cartridges`, `skills`, or `curriculum_units` rows, so a paired device opening `/wall` today receives `404 unknown_cartridge` on every tile and falls back to the static preview.
2. `buildInquirySrcDoc` and `BOAT_SRCDOC` in `cartridges/wall-cartridges.ts` hardcode their single showcase unit inside `srcDoc` instead of accepting `boot.assignment` / `boot.settings` from `kernel:boot`, `app/kernel-shell.tsx` hardcodes `todayIso = "2026-12-05"`, `pickDeduplicatedUnits` only checks a single `subjectKey` string instead of multi-tag `subject_tags[]`, and `bootSession()` does not yet enforce `cartridges.status = 'approved'`, `family_cartridges`, or `blackballs`.
3. `Sulafat` TTS (`kernel/speech/google-cloud.ts` + `/api/speech/say`) only caches on local disk (`public/wall-audio/` and `.speech-cache/`), not in Cloudflare R2, and `kernel/speech/allowlist.ts` only permits hardcoded showcase sentences rather than phrases belonging to approved database `curriculum_units`.

Finishing and releasing this slice brings the database-backed Wonder Wall, Boat settings, and R2 `Sulafat` audio cache online end-to-end — completing all four slices of **The Wonder Wall & Tutor Kernel** so the entire project goal moves to `live`.

## What is true when this is done

1. **Dynamic Cartridge `assignment` & `rubric` support + canonical Commons catalog (`cartridges/`, `scripts/wall-seed.mts`).**
   - `InquiryLayer` in `cartridges/wall-cartridges.ts` gains optional `rubric?: string` (forwarded in `cartridge:judge` alongside `cardText` and `acceptedAnswers`) so the live LLM judge grades real conceptual understanding (for example, requiring `Look` Layer 1 answers to connect Plato's and Aristotle's gestures to ideas above vs. the observable world around us rather than passing `"two guys in robes"`), while keeping `accepted` compatible with `judgeByWordRule` for the \$0 public preview.
   - `buildInquirySrcDoc` reads `msg.payload.assignment` on `kernel:boot`:
     - When `msg.payload.assignment` carries a valid `InquiryUnit` payload (from Postgres `curriculum_units`), the Cartridge renders and teaches that unit dynamically (resetting `state` cleanly if `state.unitId !== activeUnit.unitId` while preserving saved layer/clue progress when resuming the same `unitId`).
     - When `msg.payload.assignment.lowerDoorstep === true` (the avoidance doorstep accommodation), if the unit provides an optional `doorstepHint` or shorter Layer 1 intro, or by default without extra chrome, it boots cleanly at Layer 1 without nagging or locking anything.
     - When `msg.payload.assignment` is `null` (unpaired public `/wall` preview), the Cartridge renders its built-in showcase unit identically to today (preserving all 42 `public/wall-audio/*.mp3` clips untouched).
   - `BOAT_SRCDOC` reads `msg.payload.settings` / `msg.payload.assignment` on `kernel:boot` so a child's assigned or configured multiplication tables (e.g., `goods` / `price` pairs such as `5s & 6s` vs. default `3s & 4s`, and `skillKeys`) apply dynamically while defaulting to `Cedar Timber ($3)` and `Woven Rope ($4)` (`math.times-3-4`) on the unpaired preview.
   - `cartridges/wall-catalog.ts` + idempotent `npm run wall:seed` (`scripts/wall-seed.mts`, with `wall:seed:live` defined in `package.json` and **never** run in this job) upserts into `quark-tutor-test`:
     - **Canonical multi-domain `skills`** covering the Wonder Wall & Boat units (e.g. `art.visual.perspective`, `science.engineering.optics`, `music.harmony.canon`, `music.harmony.intervals`, `world.engineering.roman-arches`, `world.navigation.wayfinding`, `story.fables.aesop`, `math.times-3-4`, `math.times-5-6`).
     - **All 6 canonical `cartridges` (`status: 'approved'`)**: `look`, `wonder`, `listen`, `world`, `story` (`kind: 'exploration'`, multi-domain `domains[]`) and `boat` (`kind: 'practice'`, `domains: ['math']`, `skill_keys: ['math.times-3-4', 'math.times-5-6']`).
     - **Approved `curriculum_units` (`approved: true`)**: at least **2 distinct approved units per Inquiry Cartridge** (`>= 10` Inquiry units total across varied lenses and intentionally overlapping `subject_tags` on at least one pair across Cartridges so cross-tile multi-tag deduplication is genuinely proven, plus at least one unit carrying ʻŌlelo Hawaiʻi vocabulary so Hawaiian-IPA R2 caching is proven end-to-end). Every unit uses only sandbox-safe media (existing same-origin `/wall-media/*.webp` assets, inline `data:image/svg+xml` diagrams, built-in WebAudio `"round"` / `"fifth"` motifs, or clean text-first `Story` cards — zero external image URLs).

2. **Database-backed Daily Wall Composer, governance guards, and assignment tracking (`kernel/planner/`, `kernel/turns/persist.ts`, `app/api/kernel/wall/route.ts`, `app/kernel-shell.tsx`).**
   - Replace hardcoded `todayIso = "2026-12-05"` in `app/kernel-shell.tsx` with the real local `YYYY-MM-DD` date on unpaired screens and the server's family-timezone `today` on paired screens.
   - Upgrade `pickDeduplicatedUnits` in `kernel/planner/wall-composer.ts` so each `CandidateUnit` carries `subjectTags: string[]` (in addition to `subjectKey` / `domains`), refusing to schedule two tiles in the same week that share **any** normalized `subject_tags` entry or `subjectKey`, while preferring `tile.preferredLens` (especially when `tile.lowerDoorstep === true`) and recycling previously scheduled-but-unopened units (`seenByChild === false`).
   - Enforce **Founding Rules #2 & #5** in both the daily wall loader (`kernel/planner/wall-loader.ts` + `GET /api/kernel/wall`) and `bootSession()` (`kernel/turns/persist.ts`):
     - Refuse any Cartridge whose `cartridges.status !== 'approved'`.
     - Respect `family_cartridges`: child-specific row (`child_id = device.childId`) overrides household row (`child_id is null`); `enabled = false` or `slots_per_day = 0` hides the tile and refuses boot (`403 cartridge_disabled`). When a family has no `family_cartridges` rows yet, default to the 6 approved Wonder Wall tiles enabled at `1` slot/day.
     - Respect active `blackballs` (`lifted_at is null`): filter out and refuse any blackballed `cartridge_id`, any unit whose `values_points` overlap a blackballed `point_number`, and any unit whose `subject_tags`, `domains`, or `subjectKey` match a blackballed `topic` (case-insensitive).
     - Compose today's wall for a paired child (`GET /api/kernel/wall`):
       - Computes `daysSinceLastOpened` per enabled Cartridge from the child's prior active session days and `learning_events`, plus `deepChoicesByLens` from `chose_deeper` turns (`AVOIDANCE_DAYS_THRESHOLD = 3` sets `lowerDoorstep: true` and `preferredLens` to the child's strongest lens — never locking other tiles).
       - Uses existing `assignments` rows for `scheduled_day = today` (`policy = 'passed'`, `status in ('live', 'done')`); for enabled Wonder Wall slots without a row for `today`, selects an unseen, non-blackballed, cross-week subject-deduplicated `approved = true` unit matching the child's `reading_band` (falling back across reading bands only if none exists for that band) with `values_points = '{}'` (neutral Commons units requiring no contested-values override) and creates/returns today's `live` (`policy = 'passed'`) assignment. (Units carrying non-empty `values_points` are never auto-promoted to `live` without an explicit passed assignment.)
       - Returns the ordered tile lineup (`cartridgeId`, `word`, `tagline`, `position`, `lowerDoorstep`, `status: 'live' | 'done'`) with zero child PII.
     - `bootSession()` attaches today's safe assignment payload (`{ unitId, assignmentId, lowerDoorstep, ...unitPayload }`) into `KernelBootPayload.assignment`, `commitTurn()` records `assignment_id` on `learning_events` (and marks the assignment `status = 'done'` when Layer 1+ is cleared or the tile completes), and `KernelShell` renders the server-composed daily wall lineup when `paired === true` while keeping the static 6-tile preview when `paired === false`.

3. **Three-tier `Sulafat` TTS cache with Cloudflare R2 + database speakable allowlist (`kernel/speech/`, `app/api/speech/say/route.ts`).**
   - Upgrade `kernel/speech/google-cloud.ts` and `/api/speech/say` to a clean three-tier cache keyed by deterministic `speechCacheKey(voice, text, useHawaiianIpa)` (`r2Key = "speech/sulafat/" + hash + ".mp3"`):
     1. **Tier 1 — Static showcase bundle (`public/wall-audio/<hash>.mp3`):** instant, \$0, zero network calls (all 42 public showcase clips hit here).
     2. **Tier 2 — Local disk cache (`.speech-cache/<hash>.mp3`):** fast local hit when present.
     3. **Tier 3 — Cloudflare R2 (`getR2Object(r2Key)` when `R2_*` env vars are set):** shared global Commons audio cache at \$0 egress! Served with `X-Speech-Cache: HIT` (or `X-Speech-Cache-Source: static | disk | r2`) and full HTTP `200` / `206 Partial Content` byte-range support for iPad Safari — **even when live cloud synthesis is paused in production**.
     - **On a cache miss** (allowed when `checkLiveCloudSpeechGuard()` passes **or** the request carries a valid paired device token, and Google credentials are present):
       - Synthesize once via Google Cloud Chirp 3 HD (`en-US-Chirp3-HD-Sulafat`) using `normalizeForVoice` + `toSsmlWithHawaiianIpa`.
       - Write to `.speech-cache/` (best-effort) **and**, when `R2_*` env vars are configured, upload to Cloudflare R2 (`putR2Object(r2Key, bytes, { contentType: "audio/mpeg", cacheControl: "public, max-age=31536000, immutable" })`), upsert `content_items` (`source_slug: "quark-tts"`, `external_id: hash`, `media_type: "audio"`, `license: "CC BY 4.0"`, `attribution: "Quark Tutor Sulafat TTS"`, `r2_key: r2Key`, `source_url: publicR2Url(r2Key) ?? ("r2://" + r2Key)`, `approved: true`), and log to `spend_ledger` (`kind: "tts_generate"`, `provider: "google"`, `model: TUTOR_VOICE`, `units: charCount`, `cost_usd: (charCount * 30) / 1_000_000`, non-fatal on ledger/metadata hiccups).
   - Upgrade `kernel/speech/allowlist.ts` so `/api/speech/say` allows:
     - All static showcase sentences and lab test lines (works offline / with zero DB env vars on Vercel).
     - Safe `Boat` trade prompts across configured goods and crate counts.
     - Any speakable line or phrase belonging to an `approved = true` row in `curriculum_units` when Supabase is configured (with a short in-memory TTL cache so repeated phrase requests don't re-query Postgres on every byte range).
     - Unapproved or arbitrary strings continue to be rejected with HTTP `404`.
   - `npm run wall:seed` pre-warms R2 for every speakable line across all seeded `curriculum_units` (checking `public/wall-audio/` and `headR2Object` first so existing clips cost `0` synthesis calls and re-running `npm run wall:seed` is completely idempotent at \$0).

4. **End-to-end verification (`npm run wall:seed` + `npm run wall:smoke`, `scripts/wall-smoke.mts`).**
   - `npm run wall:seed` populates `quark-tutor-test` Postgres (`skills`, `cartridges`, `curriculum_units`, `content_items`) and `quark-tutor-test` R2 (`speech/sulafat/*.mp3`), reporting exact row counts, R2 hits vs. newly synthesized clips, and character/USD spend (well under \$0.25 list price, \$0 within Google's monthly free tier). **Leave the canonical seeded catalog and R2 audio in `quark-tutor-test`** so `quark-tutor-test` now has a real approved Wonder Wall catalog ready for upcoming parent onboarding & pairing slices.
   - `npm run wall:smoke` (`scripts/wall-smoke.mts`, plus `wall:smoke:live` defined and never run) calls `announceTarget()` (`Target: test`) and proves end-to-end against real `quark-tutor-test` Postgres and Cloudflare R2 (cleaning up all temporary `zz-wall-smoke-<uuid>` family/child/device/blackball/session rows in `finally` while leaving the canonical catalog intact):
     1. **Catalog & RLS check:** All 6 Wonder Wall Cartridges (`look`, `wonder`, `listen`, `world`, `story`, `boat`) are `approved` with `>= 2` approved units per Inquiry Cartridge; a signed-in guardian sees approved units and `0` unapproved units.
     2. **Daily rotation, multi-tag dedup, recycling, and avoidance doorstep:** For a temporary paired child, verifies daily tile order rotates across dates, two units sharing a `subject_tags` tag across different Cartridges are never scheduled together in the same week, `>= 3` active days skipping a Cartridge sets `lowerDoorstep: true` and picks a unit matching the child's strongest `chose_deeper` lens without locking other tiles, and an unopened unit stays available on a later day while a completed unit is not repeated.
     3. **Governance & blackballs (Rules 2 & 5):** Disabling a tile in `family_cartridges` or placing an active `blackballs` row (by `cartridge_id`, `topic`, or `values_points`) immediately removes it from `/api/kernel/wall` and refuses `bootSession` (`403`).
     4. **Dynamic Cartridge boot, rubric judge, and assignment completion:** Boots an Inquiry unit whose `unitId` differs from the static showcase card, verifies `KernelBootPayload` passes `assertPrivacySafeBoot`, verifies `learning_events.assignment_id` is recorded and `assignments.status` advances to `'done'`, and verifies `Boat` boots with custom `5s & 6s` settings from `family_cartridges.settings`.
     5. **Cloudflare R2 `Sulafat` audio cache (English + Hawaiian IPA):** Requests `/api/speech/say` (or the speech service) for a seeded database-only unit line (not in `public/wall-audio/`, with local `.speech-cache/` bypassed/cleared for that hash) and for the Hawaiian-vocab unit line (`X-Hawaiian-Ipa-Count >= 1`), proving both stream valid `audio/mpeg` directly from Cloudflare R2 (`HIT` from R2 with `0` new Google TTS calls on repeat request and `206` byte-range support), while an unapproved string still returns `404`.

## What Code will meet (check each, minding the deny list)

- **Deny-list discipline (`~/.claude/settings.json`):** Never read secret env files, never run remote `supabase` CLI push/link/reset commands, and never put denied literal substrings (secret env filenames, remote `supabase` phrases, `--db-url`, `--linked`, `gh secret set`, `vercel env pull`) on a Bash command line or inside a `git commit -m` message. Keep `--env-file=...` strictly inside `package.json` scripts (`npm run wall:seed`, `npm run wall:smoke`).
- Look at `kernel/speech/google-cloud.ts` lines 20–33: it currently has an old fallback that reads `.env.local` from disk if env vars are unset — leave or clean that carefully without ever reading `.env.local` yourself, and ensure module import never throws when env vars are absent on Vercel.
- All open questions are settled and the kid-screen chrome does not change (`Back to wall` at top, voice/answer bar below, calm unhighlighted reading), so **this brief runs straight through with one stop at the end (the plate)**.

## Stops

1. **The plate (single end stop).**
   - Pull/rebase `origin/phase-1-kernel` (`--autostash`), move the board row to `building` in `docs/board.md`, commit `docs/board.md`, `docs/decisions.md`, and `docs/db-wall-r2-audio-slice.md` by name, and build steps 1–4 above.
   - Run `npm test`, `npm run typecheck`, `npm run build`, `npm run storage:smoke`, `npm run judge:smoke`, `npm run wall:seed` (twice, proving the second run makes `0` TTS synthesis calls), and `npm run wall:smoke`.
   - Verify in the browser against a local production server (`next start`) both the unpaired public `/wall` preview (\$0 static showcase + `public/wall-audio/` hits) and a paired screen booting database Commons units + streaming R2-cached `Sulafat` audio (`200`/`206`), then clean up any temporary paired smoke family/device rows.
   - Write the report state to `docs/reports/<YYYY-MM-DD>-db-wall-r2-audio.md`, commit it on `phase-1-kernel`, print it, and stop for Brandon's `/wwc:close` or `/wwc:release` (note: at close/release, this completes `4 of 4` slices of *The Wonder Wall & Tutor Kernel*, so both this slice and the project row *The Wonder Wall & Tutor Kernel* move to `live`).

## Decided already (do not reopen)

- **Zero schema migrations needed:** everything fits inside `0001_kernel_foundation.sql` (`skills`, `cartridges`, `family_cartridges`, `blackballs`, `content_items`, `curriculum_units`, `assignments`, `cartridge_states`, `sessions`, `learning_events`, `spend_ledger`).
- **Keep canonical `wall:seed` catalog & R2 audio in `quark-tutor-test`**, while cleaning up all temporary `zz-*` smoke families, children, devices, sessions, and events.
- **Unpaired public `https://quarktutor.org/wall` stays 100% static and \$0** with zero Vercel secrets required.
- **Hands off `../quark`, hands off `docs/bugs.md`, and named-file `git add` only.**

## Not in this job

- Ear-tuning the ʻŌlelo Hawaiʻi phoneme spellings in `kernel/speech/pronunciation.ts` (tracked separately as its own audio-listening job in `docs/bugs.md` before family changeover; this slice wires and proves the R2 caching pipeline for both English and Hawaiian-IPA SSML clips).
- Seeding `values_points` (1..24) or building the Guardian sign-in, Belief Quiz, and 6-digit pairing UI (that is the next project on `docs/board.md`: *Quick parent setup, belief quiz & screen linking*).
- Automated LLM lesson authoring from Core Knowledge / open sources (that is *Provider-agnostic authoring from freely available knowledge*, which will write straight into the `curriculum_units` + R2 audio pipeline built here).
