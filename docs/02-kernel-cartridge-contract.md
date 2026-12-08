# 02 — Kernel ↔ Cartridge Data & Wire Contract

**Design Rule:** Every screen a child interacts with is an Educational Cartridge running inside `<iframe sandbox="allow-scripts">` (`CSP: connect-src 'none'`). Every Cartridge maps onto **at least one canonical skill** in `skills` and uses **six fixed Postgres table groups** ([0001_kernel_foundation.sql](../supabase/migrations/0001_kernel_foundation.sql))—so adding Cartridge #300 requires **zero database schema changes**.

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
   - `skills`: `key` (`'math.times-3-4'`), `domain`, `title`, `search_terms[]`, `grade_band`, `prerequisites[]`, `recommended_cartridge_id` (the current empirical delayed-recall champion).
   - `cartridges`: `id`, `version`, `status` (`'dev_only' | 'approved'` — **full human, security, and skill-naming review required before any child sees a Cartridge**), `skill_keys[]` (`>= 1`), `capabilities[]`, and `schemas` (`settingsSchema`, `stateSchema`, `unitSchema`, `telemetrySchema`).
2. **`family_cartridges` (Parent Lineup & Settings):**
   - `(family_id, child_id nullable, cartridge_id, enabled, slots_per_day, settings jsonb)` — `child_id is null` sets a household-wide rule shared across siblings; non-null overrides for one child.
3. **`curriculum_units` + `assignments` (Shared Commons & Per-Family Gate):**
   - `curriculum_units`: Global nickname-free units written once (`cartridge_id`, `skill_keys[]`, `reading_band`, `lens`, `values_points[]`, `framing`, `payload jsonb`).
   - `assignments`: Per-child scheduled queue (`week_start`, `scheduled_day`, `status: 'review' | 'live' | 'done'`, `policy: 'pending' | 'passed' | 'blocked'`, `policy_notes`).
4. **`cartridge_states` (Per-Child Save File):**
   - `(child_id, family_id, cartridge_id, schema_version, revision, state jsonb <= 64 KB)` — optimistic concurrency via `revision`, zero PII.
5. **`learning_events` (Monthly Range-Partitioned Unified Turn Log):**
   - **Planner & safety columns:** `session_id`, `cartridge_id`, `assignment_id`, `skill_keys[]`, `mode` (`teach | check | practice`), `outcome` (`right | close | hint | miss | dont_know | handoff | info`), `hints_used`, `duration_ms`, `rushed`, `input_mode`.
   - **Guardian-private columns (never exported to research):** `child_input`, `parent_summary` (`<= 240 chars` plain-English line for `/parent` and the weekly digest).
   - **Anonymizable telemetry (`telemetry jsonb`):** Validated numbers/booleans/enums only—zero free-text strings.
6. **`skill_states` + `review_queue` (Learner Mastery & Spaced Delayed Recall):**
   - `skill_states`: `(child_id, skill_key, place: 'not_yet' | 'working' | 'done', p_known, attempts)`.
   - `review_queue`: FSRS delayed-recall queue (`due_at`, `stability`, `difficulty`, `reps`, `lapses`, `check_payload jsonb`).

---

## 3. Typed `postMessage` Protocol (`kernel/bridge/protocol.ts`)

### Kernel → Cartridge (`KernelToCartridgeMessage`)
- `kernel:boot` — delivers `{ protocolVersion, today, childSeed, familySeed, sharedDaysPlayed, readingBand, ageBand, mediaOrigin?, settings, skills, state, revision, assignment }` (`mediaOrigin` is validated as a bare `http:`/`https:` origin for same-origin `/wall-media/` images; zero child PII).
- `kernel:childInput` — delivers `{ text, inputMode: "talk" | "type" | "tap" }` when the child submits or speaks an answer via the outer Kernel bar.
- `kernel:readProgress` — optional playback progress signal `{ lineId, phraseIndex, playing }` (currently ignored by Wonder Wall Cartridges so text stays calm and unhighlighted like a printed page, per 8 Dec 2026 decision).
- `kernel:judgeResult` — returns `{ requestId, verdict, fallbackUsed }`.
- `kernel:commitAck` — returns `{ requestId, revision, sessionAction: "continue" | "slow_down" | "end_session" }`.

### Cartridge → Kernel (`CartridgeToKernelMessage`)
- `cartridge:ready` — registers `{ title, readableLines, primaryLineId, inputConfig }` (with optional exact `phrases[]` per `ReadableLine`) so the Kernel's *"Read it to me"* button knows the exact allowed lines on screen (preventing open speech-synthesis abuse).
- `cartridge:updateLines` — updates `readableLines` and `inputConfig` when a new layer, hint, or market screen opens.
- `cartridge:resize` — reports `{ height }` (finite positive number observed via `ResizeObserver` on the card) so `KernelShell` auto-sizes the sandboxed iframe cleanly (clamped to `320–2400 px`) without a trapped inner scrollbar.
- `cartridge:judge` — asks the Kernel to judge a free-text answer against `{ prompt, acceptedAnswers, rubric, childAnswer, hintsShown }`.
- `cartridge:commitTurn` — atomically saves `{ nextState, expectedRevision, event, reviewToSchedule? }`.
- `cartridge:completeTile` — signals `{ reason: "done_today" | "handoff" | "paused", handoffLine?, dinnerQuestion? }`.
