# As built

What exists in `quark-tutor` right now, newest first. Updated at every `/wwc:close` and `/wwc:release`.

---

## 6 December 2026: Clean public baseline (`github.com/quark-tutor/quark-tutor`) and `phase-1-kernel`

**Where it stands:** Public repository `https://github.com/quark-tutor/quark-tutor` is live. `main` holds the clean 43-file initial baseline at commit `8005c87` (unused spike scratch files `cartridges/demo-cartridges.ts` and `scripts/speech-smoke.mts` removed; `npm test`, `npm run typecheck`, and `npm run build` all passing; zero secrets, caches, certificates, or child names tracked). Working branch `phase-1-kernel` holds the WWC close records ready for fast-forward release to `main`. **No Supabase project or R2 bucket connected yet**, and **`../quark` (v1 live) completely untouched**. Next up: *Test/live Supabase & Cloudflare R2 storage plumbing*.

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
