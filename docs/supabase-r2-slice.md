# Brief: test/live Supabase & Cloudflare R2 storage plumbing

**Phase 1 work on `phase-1-kernel`.** Drafted 22 December 2026 in the chat. Board row: "Test/live Supabase & Cloudflare R2 storage plumbing", at *next*, under the project *The Wonder Wall & Tutor Kernel*. `docs/board.md`, `docs/decisions.md`, and this brief carry uncommitted chat updates on `phase-1-kernel`: at job start Code pulls/rebases with `--autostash` and commits them with the row moved to *building*.

**Status: ready.**

**Size:** a job. Nothing visual on screen changes, no live database exists yet, no paid AI API is called, and nothing in `../quark` (or Quark v1's databases) is touched.

## Read first

- `CLAUDE.md`, `README.md`, `docs/as-built.md`, `docs/decisions.md`, `docs/02-kernel-cartridge-contract.md`, `supabase/migrations/0001_kernel_foundation.sql`, and `../working-with-claude/templates/migrations.yml`.

## Before the job (completed by Brandon & the chat, 22 December 2026)

1. Created dedicated Free-tier Supabase organization `Quark Tutor Test` and project `quark-tutor-test` (`West US (Oregon)` / `us-west-2`, completely separate from Quark v1's Pro organization).
2. Added `SUPABASE_DB_URL_TEST` (the `quark-tutor-test` Session Pooler connection string) as a repository secret on `github.com/quark-tutor/quark-tutor`, and created the `supabase-live` GitHub environment restricted exclusively to `main` (with `SUPABASE_DB_URL_LIVE` left unset until a live `quark-tutor` database exists).
3. Created Cloudflare R2 bucket `quark-tutor-test` (`WNAM`), enabled its `r2.dev` Public Development URL, created a bucket-scoped Read & Write API token, and populated all `QUARK_TARGET=test`, `SUPABASE_*`, and `R2_*` variables locally (untracked).

## Why

The public website and static `/wall` showcase are live at `https://quarktutor.org`, and every upcoming software slice on the board — the live multi-provider answer judge & turn persistence, database-backed Wonder Wall + R2 `Sulafat` audio cache, and guardian sign-in + 6-digit screen linking — depends on `quark-tutor` having its own isolated `test` database and object storage with strict `Target: test` / `Target: LIVE` safety rails and our settled multi-domain / Exploration-vs.-Rigorous schema applied cleanly via CI.

## What is true when this is done

1. **WWC CI migrations workflow & `CLAUDE.md` Method block are wired.**
   - `CLAUDE.md` `## Method` adds a `- Migrations:` line pointing to `.github/workflows/migrations.yml`.
   - `.github/workflows/migrations.yml` is copied from `../working-with-claude/templates/migrations.yml` with the two `# the working branch` markers set to `branches: ["phase-*", main]` and `if: startsWith(github.ref, 'refs/heads/phase-')`.
2. **`supabase/migrations/0001_kernel_foundation.sql` (and `docs/02-kernel-cartridge-contract.md`) carry our settled schema refinements and full-table Row-Level Security.**
   - **Multi-domain / multi-subject array tagging:**
     - `skills` replaces its single `domain text not null` column with `domains text[] not null check (cardinality(domains) >= 1)` plus a `GIN` index (`create index on skills using gin (domains)`).
     - `cartridges` adds `domains text[] not null default '{}'` (`GIN`-indexed).
     - `curriculum_units` adds `domains text[] not null default '{}'` and `subject_tags text[] not null default '{}'` (`GIN`-indexed) so cross-disciplinary topics (e.g., *Pont du Gard* spanning history, geography, and structural physics) carry multiple subject types cleanly.
   - **Exploration vs. Rigorous/Benchmark Cartridges:**
     - `cartridges` adds `kind text not null default 'exploration' check (kind in ('exploration', 'practice', 'course', 'benchmark'))`, and relaxes `skill_keys` to `text[] not null default '{}'` with `check (kind = 'exploration' or cardinality(skill_keys) >= 1)`.
     - `curriculum_units` relaxes `skill_keys` to `text[] not null default '{}'` and enforces via a `BEFORE INSERT OR UPDATE` trigger function (`enforce_curriculum_unit_skill_keys()`) that whenever the parent row in `cartridges` has `kind <> 'exploration'`, `cardinality(new.skill_keys) >= 1` is required (while `'exploration'` Wonder Wall units may carry `'{}'`).
   - **Omakase appetite tier:** `children` adds `omakase_tier text not null default 'appetizer' check (omakase_tier in ('appetizer', 'focused', 'full'))`.
   - **Turn modes, 2027 partitions, and delayed-recall mastery ladder:**
     - `learning_events.mode` allows `('explore', 'teach', 'practice', 'check', 'benchmark')`.
     - `learning_events` carries monthly range partitions continuously from `2026_12` through `2027_12` (13 monthly partitions: `learning_events_2026_12` through `learning_events_2027_12`).
     - `skill_states.place` uses `('not_yet', 'practicing', 'checked', 'verified')`.
   - **Row-Level Security on every `public` table (zero unprotected Data API tables):**
     - All 15 per-family tables keep `enable row level security` and their `family_select` policy (`id = current_family_id()` on `families`, `family_id = current_family_id()` on the rest).
     - Enable `row level security` on the remaining 7 `public` tables as well (`values_points`, `values_packs`, `skills`, `cartridges`, `content_items`, `curriculum_units`, `spend_ledger`) with **read-only (`FOR SELECT`) policies** on approved/public catalog rows (`values_points`: `using (true)`; `skills`: `using (true)`; `values_packs`: `using (reviewed = true)`; `cartridges`: `using (status = 'approved')`; `content_items`: `using (approved = true)`; `curriculum_units`: `using (approved = true)`; `spend_ledger`: `using (family_id is not null and family_id = current_family_id())`) and **zero client write policies** so publishable/anon callers can never insert, update, or delete catalog or ledger rows over PostgREST.
   - `docs/02-kernel-cartridge-contract.md` *Section 2 (The Six Fixed Database Points)* is updated to reflect `domains[]`/`subject_tags[]`, `cartridges.kind`, `children.omakase_tier`, `learning_events.mode`, `skill_states.place`, and full-table RLS.
3. **Target guard, URL/secret scrubber, Supabase server helpers, and dependency-free Cloudflare R2 adapter are built and unit-tested.**
   - `.env.example` documents the two-target separation (`QUARK_TARGET=test` vs. `live`), all Supabase variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`), and all Cloudflare R2 variables (`R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `NEXT_PUBLIC_R2_PUBLIC_URL`), keeping existing speech comments intact.
   - `kernel/env/target.ts` provides `expectedTarget(execArgv)`, `targetProblem(expected, declared)`, `announceTarget()`, and `scrubSecrets(text, ...secrets)` — printing `Target: test (<supabase-host>)` or `Target: LIVE (<supabase-host>)`, refusing to continue when `--env-file` and `QUARK_TARGET` disagree (or when `QUARK_TARGET` is unset), and scrubbing connection strings/keys from error output. Covered by `kernel/env/target.test.ts`.
   - `@supabase/supabase-js` and `@supabase/ssr` are installed in `package.json`, and `kernel/db/supabase.ts` (`import "server-only"`) exports clean `createPublishableSupabaseClient()` and `createServiceSupabaseClient()` factories (`auth: { persistSession: false, autoRefreshToken: false }`) that validate required env vars when called without breaking builds or unit tests when env vars are absent.
   - `kernel/storage/r2.ts` (`import "server-only"`) implements a small, dependency-free S3 Signature Version 4 (`AWS4-HMAC-SHA256`, region `"auto"`, service `"s3"`, `node:crypto` + native `fetch`) client against `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${encodedKey}` supporting `putR2Object`, `getR2Object`, `headR2Object`, `deleteR2Object`, and `publicR2Url(key)`. Covered by offline deterministic SigV4 canonical-request and signing unit tests in `kernel/storage/r2.test.ts`.
4. **`0001_kernel_foundation.sql` is applied to `quark-tutor-test` by GitHub Actions, and `npm run storage:smoke` proves both Postgres + RLS and Cloudflare R2 end-to-end.**
   - `package.json` defines `"storage:smoke"` (loading local test env inside the npm script) and `"storage:smoke:live"` (loading the live env file inside the npm script; **never run `:live` in this job**).
   - Pushing `phase-1-kernel` triggers `.github/workflows/migrations.yml`, which Code watches via `gh run list --workflow migrations.yml --branch phase-1-kernel --limit 1` and `gh run watch` until green, confirming `0001_kernel_foundation.sql` applied to `quark-tutor-test`.
   - `npm run storage:smoke` (`scripts/storage-smoke.mts`) runs `announceTarget()` (asserting `Target: test`, refusing if `live`) and verifies:
     1. **Schema & triggers via service client:** All 22 base tables are reachable; inserting a temporary `'exploration'` Cartridge + multi-domain unit (`domains: ['history', 'geography', 'engineering']`, `subject_tags: ['ancient-rome', 'aqueducts']`, `skill_keys: []`) succeeds, inserting a temporary `'course'` unit with `skill_keys: []` is rejected by `enforce_curriculum_unit_skill_keys()`, inserting that `'course'` unit with a multi-domain skill (`domains: ['math', 'engineering']`) succeeds, and a `finally` block deletes the temporary smoke rows so `quark-tutor-test` ends clean (`0` leftover smoke rows).
     2. **RLS via publishable client:** Querying `families` returns `0` rows without error, and attempting to `INSERT` into `cartridges`, `curriculum_units`, or `families` with the publishable key is refused by Row-Level Security.
     3. **Cloudflare R2 round-trip & cleanup:** Uploads `__smoke/<uuid>.txt` (`Content-Type: text/plain; charset=utf-8`), reads it back byte-identical via authenticated R2 `GET` and (when `NEXT_PUBLIC_R2_PUBLIC_URL` is set) via public `https://pub-....r2.dev/__smoke/<uuid>.txt`, deletes it via `DELETE`, and confirms both authenticated `HEAD`/`GET` (`404`) and cleanup leave zero objects behind.

## What Code will meet (check each, minding the deny list)

- **Deny-list discipline (`~/.claude/settings.json`):** Never run any `supabase` CLI command against a remote database (GitHub Actions runs migrations), never read secret env files, and **never put denied literal substrings** (secret env filenames like `.env` followed by `.local`, `supabase` push/link/reset phrases, `--db-url`, `--linked`, `gh secret set`, `vercel env pull`) **on a Bash command line or inside a `git commit -m` message** (the deny list matches raw command text). Keep `--env-file=...` strictly inside `package.json` scripts and run `npm run storage:smoke`.
- Vercel has zero Supabase or R2 env vars configured (intentionally — the public site + `/wall` preview need none), so importing `kernel/db/supabase.ts` or `kernel/storage/r2.ts` must never throw at module-load time or break `npm run build` when env vars are unset.
- Nothing on screen changes visually and no open questions remain, so **this brief runs straight through with one stop at the end (the plate)** (`../working-with-claude/docs/working-with-claude.md`, *Stops*: *"Target one stop, the end; at most two. A settled brief runs straight through to Your look, or to the plate when nothing is for Brandon's eyes, with no stop 1"*).

## Stops

1. **The plate (single end stop; no *Your look* needed because nothing visual on screen changed).**
   - Pull/rebase `origin/phase-1-kernel` (`--autostash`), move the board row to `building` in `docs/board.md`, commit `docs/board.md`, `docs/decisions.md`, and `docs/supabase-r2-slice.md` by name, and build steps 1–4 above.
   - Push `phase-1-kernel`, watch `.github/workflows/migrations.yml` pass and apply `0001_kernel_foundation.sql` to `quark-tutor-test`, and run `npm test`, `npm run typecheck`, `npm run build`, and `npm run storage:smoke`.
   - Write the report state to `docs/reports/<YYYY-MM-DD>-supabase-r2.md`, commit it on `phase-1-kernel`, print it, and stop for Brandon's `/wwc:close` or `/wwc:release` (note: on `/wwc:release`, `migrations.yml`'s `live` job will run `npm test` + `npm run typecheck` and exit green with the expected warning that `SUPABASE_DB_URL_LIVE` is not set yet).

## Decided already (do not reopen)

- **Multi-domain / multi-subject `text[]` arrays (`domains`, `subject_tags` with `GIN` indexes)** across `skills`, `cartridges`, and `curriculum_units` (Brandon, 22 Dec 2026).
- **Separate Free-org `quark-tutor-test` Supabase project + dedicated `quark-tutor-test` R2 bucket**; Quark v1 (`../quark` and its Pro Supabase org) is strictly off-limits.
- **Dependency-free SigV4 R2 client (`node:crypto` + `fetch`)** rather than pulling `@aws-sdk/client-s3` into `node_modules`.
- **Named-file `git add` only** (`never git add . / -A / commit -a`).

## Not in this job

- Creating a `LIVE` Supabase project or `LIVE` R2 bucket (waits until family shadow-week readiness so no second database sits idle).
- Wiring `/wall` or the answer judge to read/write database rows (those are the very next two slices on `docs/board.md`, now unblocked by this plumbing).
- Adding any Supabase or R2 secrets to Vercel (public `quarktutor.org` continues serving pre-baked static `/wall` assets with zero secrets).
