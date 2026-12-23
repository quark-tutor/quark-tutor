# Quark Tutor — instructions for Code (`wwc`)

## Method

The `wwc` method (`../working-with-claude/docs/working-with-claude.md`, `/wwc:job` and its companion skills, whether run in Claude Code or a fresh Antigravity build session) reads these names; its skills name no project file themselves.

- As built: `docs/as-built.md`
- Decisions: `docs/decisions.md`
- To test: none; a check is taken at a stop before the close, never parked
- Board: `docs/board.md`
- Board page: `npm run docs:board` (writes `Quark Tutor board.html` at the repository root, untracked; skip it in a side worktree)
- Branches: working `phase-*` (a phase job runs on its phase branch, a tooling job on a tooling branch, never `main`); finished `main`, and a push or merge to `main` is Brandon's go
- Release: `/wwc:release` when `main` has not moved; otherwise Brandon merges by hand
- Migrations: applied by `.github/workflows/migrations.yml` on a push of the phase branch that changes `supabase/migrations` (test: `quark-tutor-test`), after the tests pass. A job pushes, watches the run (`gh run watch`) and reports it; a brief has no database-push stop. Live: no live database exists yet, so `SUPABASE_DB_URL_LIVE` is unset and the workflow's live job runs the tests and ends with a warning
- Tests: `npm test`, and `npm run typecheck`
- Bugs: `docs/bugs.md`, a bullet at the top of the list under `## Bugs`: `- <date>, <where> (<phase N or tooling>): <what happened>; expected: <what should have happened>. <File, if any.> Size: <minutes, an hour, a job>.` No screenshot is saved: the repository is public.
- Also read at /job: `README.md`, `docs/as-built.md`, `docs/decisions.md`, `docs/bugs.md`; by search, the spec pages in `docs/01-blueprint.md` through `docs/05-wonder-wall-cartridges.md` and `supabase/migrations/` that the brief touches
- Also at close: update `docs/as-built.md` (date, what is merged, what is on which branch, what is next), `docs/decisions.md` for any choice settled in the job, the *How it is built* / *Decided:* lines of any spec page touched, and the `README.md` status line so it agrees. The repository is public: nothing written names a child.
- Read-back adds: any live database (and the hard rule that Quark v1 in `../quark` and its live database are never written to), API spend, anything a child could see, anything naming a child in the public repository; if a choice touches a guardian's say, AI-provider Terms of Service purity, or one of the project's rules, say so

Quark Tutor (`quarktutor.org`) is an open, zero-profit tutoring platform that works for parents: a small Trusted Kernel, hermetically sandboxed Educational Cartridges (`<iframe sandbox="allow-scripts">` with `connect-src 'none'`), and a shared Open Curriculum Commons gated per family. Read this file first, then `README.md`, `docs/as-built.md`, and `docs/decisions.md`.

## Rules that never bend

1. **Not a brainwashing engine.** The tutor teaches how to think, never hides that others believe differently, never uses fear or shame, and never teaches a child to look down on anyone.
2. **Every active guardian has an equal say.** Any guardian can blackball a topic or unit unilaterally; only that guardian can lift it. Nothing reaches a child without a guardian's *"Looks good"* tap.
3. **Hints, never answers.** The child guesses first. Speech-to-Text never receives answer-key biasing. Hints are a conversation, not a giveaway button, and the final step hands off to a person.
4. **No engagement hooks.** No autoplay, infinite scroll, streaks, notifications, leaderboards, outbound links, ads, or rewards designed to pull children back onto a screen. Rushing ends the session calmly. The tutor is a guide, not a friend or companion.
5. **Nothing reaches a child unchecked.** Every Cartridge passes code, sandbox, and skill-naming review; every curriculum unit passes the family's policy gate and parent tap before a child can open it.
6. **Minimal data and zero child names on kid screens.** Never store a child's full name, photo, school, or address. Never display or speak a child's nickname on kid screens or in TTS audio (allows shared family audio caching and prevents parasocial attachment). Cartridges never receive child identity.
7. **Minimalism on kid screens.** While a Cartridge is loaded, non-cartridge Kernel chrome stays at the absolute minimum: a single `Back to wall` button at the top and the voice/answer bar below. Engineering lab tools stay hidden behind `?lab=1`.
8. **Effort words, never brilliance words.** "For kids who keep trying," not "for smart kids."
9. **Zero profit and zero ToS gray areas.** Never use headless consumer-subscription proxies or scraped credentials. Keep model adapters provider-agnostic.
10. **Naming.** Don't rename "Quark" or "Wonder Wall". Don't add "AI" to any user-facing name (`quarktutor.org`).

## Relationship to Quark v1 (`../quark`)

Brandon's family currently runs Quark v1 (`C:\Users\BrandonReisen\Documents\quark`) live every night. Until the planned shadow week and family changeover are complete:
- **Never edit, commit to, or push `../quark` from a `quark-tutor` job.**
- **Never write to Quark v1's live or test Supabase databases.** Even the future v1 → v2 family importer is strictly read-only against v1 and proven on `quark-tutor`'s own `test` project first.

## Where things are

- `docs/01-blueprint.md` — 30,000-foot architecture, Kernel + Cartridges + Commons layout, rollout stages.
- `docs/02-kernel-cartridge-contract.md` — Fixed 6-point Postgres contract, privacy firewall, and typed `postMessage` wire protocol.
- `docs/03-platform-architecture.md` — 5-minute parent onboarding, write-once/gate-per-family curation, contributor doors, and voice scaling.
- `docs/04-resilience-and-anti-capture.md` — Structural defenses against capture, copyright attacks, weaponization, and deplatforming.
- `docs/05-wonder-wall-cartridges.md` — Wonder Wall Inquiry Cartridges (`Look · Wonder · Listen · World · Story` + `Boat`), interest-led variable depth, and *"lower the doorstep, never mandate"*.
- `supabase/migrations/` — Fixed Kernel + Cartridge SQL schema (`0001_kernel_foundation.sql`).
- `kernel/` — Trusted Kernel modules (`bridge/`, `speech/`, `planner/`).
- `cartridges/` — Sandboxed Cartridge definitions (`wall-cartridges.ts`).
- `app/` — Next.js App Router shell and `/api/speech/*` endpoints.

## Stops

Two kinds and no third: a planned stop the brief names, and an emergency stop when off-course (`../working-with-claude/docs/working-with-claude.md`, *Stops*).

- A brief puts a planned stop before any command against a `LIVE` database, anything that moves money or exceeds \$25 in API spend, anything that sends to a real person, and anything a real child will see.
- One writer per working tree: the planning chat never edits code files in this folder while a build session is open in it.
- Findings outside the brief go in the job's report (`docs/reports/YYYY-MM-DD-<name>.md`) under *Found, not built*, and nowhere else: never onto `docs/board.md` or `docs/bugs.md` without Brandon's word through the chat.
