# 02 — Kernel ↔ Cartridge Data & Wire Contract

**Design Rule:** Every screen a child interacts with is an Educational Cartridge running inside `<iframe sandbox="allow-scripts">` (`CSP: connect-src 'none'`). Every rigorous Cartridge (`practice`, `course`, `benchmark`) maps onto **at least one canonical skill** in `skills` (a Wonder Wall `exploration` Cartridge may name none), and every Cartridge uses **six fixed Postgres table groups** ([0001_kernel_foundation.sql](../supabase/migrations/0001_kernel_foundation.sql))—so adding Cartridge #300 requires **zero database schema changes**.

---

## 1. The Privacy Firewall

| Withheld from Every Cartridge | Passed Across the Bridge Instead |
| :--- | :--- |
| `family_id`, `child_id`, `device_id`, `guardian_id` | Per-cartridge HMAC-derived `childSeed` and `familySeed` (deterministic for sibling fairness and reproducible games, unlinkable across Cartridges) |
| `nickname`, `birth_month`, `sex`, `email` | Coarse `readingBand` (`read_to`, `reads_alone`, `chapter_books`, `fluent`) and `ageBand` (integer age or grade band). **Kid screens and TTS never use nicknames.** |
| `values_settings`, `blackballs`, `careful_about`, `statement` | Only pre-gated `assignment` payloads (`policy = 'passed'`) + Kernel-mediated `ai.tutor()` calls |
| Raw microphone PCM or browser speech APIs | Clean transcribed text via Kernel's outer Hold-to-Talk bar (`hear`), and calm printed-page audio playback triggered via Kernel's *"Read it to me"* bar (`say`) |
| External museum / Wikimedia URLs | Same-origin Kernel media (`img-src ${origin} data:;` via validated `mediaOrigin` in `kernel:boot`) or signed, short-lived Kernel/R2 URLs to approved `content_items` only |

---

## 2. The Six Fixed Database Points

1. **`skills` + `cartridges` (Canonical Skill Graph & Cartridge Registry):**
   - `skills`: `key` (`'math.times-3-4'`), `domains[]` (`>= 1`, GIN-indexed), `title`, `search_terms[]`, `grade_band`, `prerequisites[]`, `recommended_cartridge_id` (the current empirical delayed-recall champion).
   - `cartridges`: `id`, `version`, `status` (`'dev_only' | 'approved'` — **full human, security, and skill-naming review required before any child sees a Cartridge**), `kind` (`'exploration' | 'practice' | 'course' | 'benchmark'`, default `'exploration'`), `domains[]` (GIN-indexed), `skill_keys[]` (may be empty only when `kind = 'exploration'`; every rigorous kind names `>= 1`), `capabilities[]`, and `schemas` (`settingsSchema`, `stateSchema`, `unitSchema`, `telemetrySchema`).
   - **Exploration vs. rigorous:** an `'exploration'` Cartridge is the Wonder Wall — curiosity with no syllabus, so it need not name a skill. `'practice'`, `'course'` and `'benchmark'` Cartridges teach or measure, so each must.
2. **`family_cartridges` (Parent Lineup & Settings):**
   - `(family_id, child_id nullable, cartridge_id, enabled, slots_per_day, settings jsonb)` — `child_id is null` sets a household-wide rule shared across siblings; non-null overrides for one child.
   - **As built:** with no row, the six Wonder Wall Cartridges are on and any other is off; `enabled = false` or `slots_per_day = 0` hides the tile and refuses its boot. Boat's `settings` are `{ goods: [{ id, price, maxCrates? }], skillKeys? }`.
   - `children.omakase_tier` (`'appetizer' | 'focused' | 'full'`, default `'appetizer'`) is the guardian's Omakase appetite lever for that child: Wonder Wall curiosity, Wonder Wall plus chosen rigorous subjects, or the full curriculum spine.
3. **`curriculum_units` + `assignments` (Shared Commons & Per-Family Gate):**
   - `curriculum_units`: Global nickname-free units written once (`cartridge_id`, `skill_keys[]`, `domains[]`, `subject_tags[]`, `reading_band`, `lens`, `values_points[]`, `framing`, `payload jsonb`). `domains[]` and `subject_tags[]` are GIN-indexed, because real topics rarely sit in one box: *Pont du Gard* is history, geography and structural engineering at once.
   - A unit's `skill_keys[]` may be empty only under an `'exploration'` Cartridge. The `enforce_curriculum_unit_skill_keys()` trigger (`BEFORE INSERT OR UPDATE`) reads the parent Cartridge's `kind` and rejects a unit with no skill under any rigorous kind.
   - `assignments`: Per-child scheduled queue (`week_start`, `scheduled_day`, `status: 'review' | 'live' | 'done'`, `policy: 'pending' | 'passed' | 'blocked'`, `policy_notes`).
   - **As built:** `GET /api/kernel/wall` fills an empty slot with an approved unit whose `values_points` is empty, as a `live`, `passed` assignment, with no guardian tap until the guardian screen exists. A unit with a value point appears only through an assignment that has already passed.
4. **`cartridge_states` (Per-Child Save File):**
   - `(child_id, family_id, cartridge_id, schema_version, revision, state jsonb <= 64 KB)` — optimistic concurrency via `revision`, zero PII.
5. **`learning_events` (Monthly Range-Partitioned Unified Turn Log):**
   - **Planner & safety columns:** `session_id`, `cartridge_id`, `assignment_id`, `skill_keys[]`, `mode` (`explore | teach | practice | check | benchmark`), `outcome` (`right | close | hint | miss | dont_know | handoff | info`), `hints_used`, `duration_ms`, `rushed`, `input_mode`.
   - **Guardian-private columns (never exported to research):** `child_input`, `parent_summary` (`<= 240 chars` plain-English line for `/parent` and the weekly digest).
   - **Anonymizable telemetry (`telemetry jsonb`):** Validated numbers/booleans/enums only—zero free-text strings.
   - **Partitions:** 13 monthly partitions, `learning_events_2026_12` through `learning_events_2027_12`. A later migration adds the months after December 2027; an event dated past the last partition is refused.
6. **`skill_states` + `review_queue` (Learner Mastery & Spaced Delayed Recall):**
   - `skill_states`: `(child_id, skill_key, place: 'not_yet' | 'practicing' | 'checked' | 'verified', p_known, attempts)` — the delayed-recall mastery ladder: practicing with hints, then checked unassisted, then verified on spaced delayed recall.
   - `review_queue`: FSRS delayed-recall queue (`due_at`, `stability`, `difficulty`, `reps`, `lapses`, `check_payload jsonb`).

### Who can reach a table, and which rows (Data API)

Two layers guard every table, and the migration refuses to finish if either is missing.

- **Grants decide whether a role may touch a table at all.** A Supabase project created after 30 May 2026 exposes no `public` table until it is granted, so `0001` grants explicitly:

  | Role | Who it is | What it holds |
  | :--- | :--- | :--- |
  | `anon` | a bare publishable key, nobody signed in | nothing |
  | `authenticated` | a signed-in guardian | `select` on the 22 tables, and nothing else |
  | `service_role` | the server's secret key | `select`, `insert`, `update`, `delete` on the 22 tables |

- **Row-Level Security decides which rows.** It is enabled on every `public` table, and every policy is read-only (`for select`):
  - The 15 per-family tables (`families`, `guardians`, `children`, `devices`, `values_profiles`, `values_settings`, `blackballs`, `family_cartridges`, `assignments`, `cartridge_states`, `sessions`, `learning_events`, `skill_states`, `review_queue`, `audit_log`): a guardian reads only their own family's rows (`family_id = current_family_id()`).
  - The 6 shared catalog tables: `values_points` and `skills` show every row; `values_packs` shows `reviewed` rows; `cartridges` shows `status = 'approved'`; `content_items` and `curriculum_units` show `approved` rows.
  - `spend_ledger`: a family reads only its own lines; a line with no family is the server's alone.
  - The 13 `learning_events` partitions are tables in their own right, and the parent's policy does not cover a partition queried directly. Each has RLS enabled with no policy and no grant, so they are reached only through `learning_events`.
- **No client ever writes.** No table has an insert, update or delete policy, and neither client role holds a write grant. Every write goes through the server with the secret key.
- **A table added later** carries its own grant and its own `enable row level security` in the migration that creates it; a new partition does too.

---

## 3. Typed `postMessage` Protocol (`kernel/bridge/protocol.ts`)

### Kernel → Cartridge (`KernelToCartridgeMessage`)
- `kernel:boot` — delivers `{ protocolVersion, today, childSeed, familySeed, sharedDaysPlayed, readingBand, ageBand, mediaOrigin?, settings, skills, state, revision, assignment }` (`mediaOrigin` is validated as a bare `http:`/`https:` origin for same-origin `/wall-media/` images; zero child PII). `assignment` is today's unit payload with `assignmentId` and `lowerDoorstep`, or those two alone for a Cartridge with no unit, such as Boat.
- `kernel:childInput` — delivers `{ text, inputMode: "talk" | "type" | "tap" }` when the child submits or speaks an answer via the outer Kernel bar.
- `kernel:readProgress` — optional playback progress signal `{ lineId, phraseIndex, playing }` (currently ignored by Wonder Wall Cartridges so text stays calm and unhighlighted like a printed page, per 8 Dec 2026 decision).
- `kernel:judgeResult` — returns `{ requestId, verdict, fallbackUsed }`, where `verdict` is `right | close | hint | not_yet | not_a_guess` (`hint`: the child answered the most recent clue instead of the question). The judge's reasoning never crosses the bridge: the Cartridge shows the line it wrote in advance for the verdict.
- `kernel:commitAck` — returns `{ requestId, ok, revision, sessionAction: "continue" | "slow_down" | "end_session", error? }`.

### Cartridge → Kernel (`CartridgeToKernelMessage`)
- `cartridge:ready` — registers `{ title, readableLines, primaryLineId, inputConfig }` (with optional exact `phrases[]` per `ReadableLine`) so the Kernel's *"Read it to me"* button knows the exact allowed lines on screen (preventing open speech-synthesis abuse).
- `cartridge:updateLines` — updates `readableLines` and `inputConfig` when a new layer, hint, or market screen opens.
- `cartridge:resize` — reports `{ height }` (finite positive number observed via `ResizeObserver` on the card) so `KernelShell` auto-sizes the sandboxed iframe cleanly (clamped to `320–2400 px`) without a trapped inner scrollbar.
- `cartridge:judge` — asks the Kernel to judge a free-text answer against `{ requestId, prompt, acceptedAnswers, childAnswer, hintsShown, cardText?, rubric? }` (`cardText` is the passage the child read; `rubric` is an optional note on what counts). The Kernel sends the judge these fields and nothing else.
- `cartridge:commitTurn` — atomically saves `{ nextState, expectedRevision, event, reviewToSchedule? }`.
- `cartridge:completeTile` — signals `{ reason: "done_today" | "handoff" | "paused", handoffLine?, dinnerQuestion? }`.
