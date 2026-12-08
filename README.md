# Quark Tutor (`quarktutor.org`)

**An open, zero-profit tutoring platform that helps parents give their children a rich, challenging, personalized education at home—built on a small Trusted Kernel, hermetically sandboxed Educational Cartridges, and a shared Open Curriculum Commons.**

- **Status (8 Dec 2026):** Public mission (`/`), conclusions-first research principles & concepts (`/research`), parent authority (`/beliefs`), and production cloud-speech cost guard are on `main` (`b019812`) at [github.com/quark-tutor/quark-tutor](https://github.com/quark-tutor/quark-tutor); upgraded Wonder Wall preview showcase (`/wall` with six public-domain/CC0 images, same-origin sandbox CSP, auto-sized cards, calm unhighlighted reading, and 42 pre-baked `$0`-runtime `Sulafat` MP3s) is closed on `phase-1-kernel` ready for release to `main`, followed by *Live Vercel deployment & domain redirects (`quarktutor.org`)* (`docs/as-built.md`).
- **Primary domain:** `quarktutor.org` (`quark-tutor.org` and `quark-ai.org` redirect via `301`)
- **Code license:** [MIT](LICENSE)
- **Documentation & shared curriculum license:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Core Architecture Documents

| Document | Purpose |
| :--- | :--- |
| [01 — 30,000-Foot Blueprint](docs/01-blueprint.md) | System vision, Kernel + Cartridges + Commons layout, and rollout stages |
| [02 — Kernel ↔ Cartridge Data Contract](docs/02-kernel-cartridge-contract.md) | The six fixed database table groups, privacy firewall, and `postMessage` wire protocol |
| [03 — Platform Subsystems & Voice Scaling](docs/03-platform-architecture.md) | 5-minute parent onboarding, write-once/gate-per-family curation, contributor doors, and million-student voice scaling |
| [04 — Resilience & Anti-Capture Charter](docs/04-resilience-and-anti-capture.md) | Structural defenses against ed-tech capture, copyright attacks, culture-war weaponization, and deplatforming |
| [05 — Wonder Wall Cartridges](docs/05-wonder-wall-cartridges.md) | The five single-word Inquiry Cartridges (`Look`, `Wonder`, `Listen`, `World`, `Story`), retiring LLM `Puzzle` for `Boat`, and interest-led variable depth + related-topic branching |
| [06 — Living Research Foundation](docs/06-research-foundation.md) | Quark Tutor's eight Core Design Principles and conclusions-first cognitive science entries with primary peer-reviewed links (mirrors `/research`) |
| [0001_kernel_foundation.sql](supabase/migrations/0001_kernel_foundation.sql) | Fixed Kernel + Cartridge Postgres schema with Row-Level Security and partitioned turn events |

## Running Slice 1: The iPad Voice, Read-Along & Cartridge Sandbox Spike

1. Install dependencies:
   ```powershell
   npm install
   ```
2. *(Optional)* Copy `.env.example` to `.env.local` and set `GOOGLE_APPLICATION_CREDENTIALS` (for Chirp 3 HD Sulafat TTS with Hawaiian IPA pronunciation rules + Chirp 3 STT comparison) and/or `GROQ_API_KEY` (for Whisper Large V3 Turbo cloud fallback comparison). On-device WebGPU Speech-to-Text works with zero keys.
3. Run on desktop:
   ```powershell
   npm run dev
   ```
4. Run over HTTPS for a real iPad on home Wi-Fi (Safari requires HTTPS for microphone capture):
   ```powershell
   npm run dev:ipad
   ```
5. Run automated tests and typecheck:
   ```powershell
   npm test
   npm run typecheck
   ```
