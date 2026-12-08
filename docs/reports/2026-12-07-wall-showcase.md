# Report: Wonder Wall preview showcase (real public-domain images and pre-baked reading voice)

**Brief:** `docs/wall-showcase-slice.md`
**Date:** 7–8 December 2026
**Branch:** `phase-1-kernel`
**Closed at:** `2026-12-08T04:51:10-10:00` (on `/wwc:release` step 0)
**Cost:** cost: not read

---

## Couldn't check
- **Physical iPad Safari portrait/landscape layout, touchscreen zoom, and iOS audio unlock:** Verified desktop rendering at `1366×960`, responsive `@media (max-width: 720px)` rules, and live HTTP `206` byte-range audio playback in Chromium, but could not test on a physical iPad screen.
- **Direct JS `img.naturalWidth` inside the browser verifier sandbox:** The browser verifier sandbox does not support `page.evaluate`; image rendering inside `<iframe sandbox="allow-scripts">` was verified via rendered element `boundingBox()` (`795×520`, `1112×455`, `796×520`, `1060×520`), inspected local gitignored screenshots, `sharp` metadata, and HTTP `200` checks.
- **Live browser-side injection test of a blocked third-party image/fetch inside the sandboxed iframe:** Verified `<iframe sandbox="allow-scripts">` (no `allow-same-origin`), injected `img-src http://localhost:3000 data:; connect-src 'none'; default-src 'none';`, zero external URLs in `WALL_CARTRIDGES`, and automated unit tests rejecting malformed/wildcard origins, without executing an injected external `fetch()` via `page.evaluate`.
- **Live Vercel deployment, GoDaddy DNS (`quarktutor.org`), Supabase, and Cloudflare R2:** Out of scope for this slice (none connected yet; Vercel deployment & DNS cutover is the next slice on `docs/board.md`).

## What was done
1. **Stop 1 (read-only design & board update, `db28699`):**
   - Verified branch `phase-1-kernel`, checked `docs/board.md` (`"Wonder Wall preview showcase"` at top of `next`, zero other rows in hand), checked deny list (`~/.claude/settings.json`), confirmed local Google TTS credentials via boolean `hasGoogleCredentials()` (`true`, never printing `.env.local`), and wrote Stop 1 to `docs/reports/2026-12-07-wall-showcase.md`.
   - On Brandon's `"Go"` (`15:11`), ran `git pull --rebase --autostash origin phase-1-kernel` (already up to date), moved `"Wonder Wall preview showcase"` to `building` in `docs/board.md`, and committed `docs/board.md`, `docs/decisions.md`, `docs/bugs.md`, `docs/wall-showcase-slice.md`, and `docs/reports/2026-12-07-wall-showcase.md` explicitly by name (`db28699`).
2. **Public-domain / CC0 Wonder Wall media (`public/wall-media/`, `959 KB` total across 6 WebP files):**
   - `look-school-of-athens.webp` (`1280×836`, `201 KB`) — Raphael, *The School of Athens* (1509–1511), Apostolic Palace, Vatican · Wikimedia Commons (`Public Domain`).
   - `look-great-wave.webp` (`1280×864`, `163 KB`) — Katsushika Hokusai, *Under the Wave off Kanagawa* (c. 1830–1832), Metropolitan Museum of Art Open Access (`CC0 1.0 Public Domain`).
   - `wonder-jwst-mirror.webp` (`1280×837`, `192 KB`) — NASA's *James Webb Space Telescope* 18-segment gold primary mirror in the Goddard cleanroom, NASA Goddard Space Flight Center · Wikimedia Commons (`Public Domain`).
   - `listen-bach-canon.webp` (`1280×628`, `168 KB`) — cropped wide landscape close-up of Johann Sebastian Bach's *Verschiedene Canones* (BWV 1087, opening canons, 1747–1748), Bibliothèque nationale de France · Wikimedia Commons (`Public Domain`).
   - `world-pont-du-gard.webp` (`1360×556`, `186 KB`) — *The Pont du Gard* Roman aqueduct (1st century CE), southern France, photograph by Pierre Blaché · Wikimedia Commons (`CC0 1.0 Public Domain`).
   - `story-crow-pitcher.webp` (`355×441`, `49 KB`) — Milo Winter, *The Crow and the Pitcher*, from *The Aesop for Children* (1919), Project Gutenberg #19994 · Wikimedia Commons (`Public Domain`).
3. **Same-origin sandbox CSP, clean-English showcase Cartridges & static `$0` production `Sulafat` voice (`579256e`):**
   - Kept `<iframe sandbox="allow-scripts">` null-origin (`allow-same-origin` never added) and `connect-src 'none'`; added validated `mediaOrigin?: string` to `KernelBootPayload` (`normalizeMediaOrigin` / `assertPrivacySafeBoot` in `kernel/bridge/protocol.ts`) and `injectMediaOriginCsp` in `cartridges/wall-cartridges.ts` locking `img-src` strictly to `window.location.origin` + `data:`.
   - Upgraded all six `/wall` tiles to clean English (`Look`, `Wonder` JWST replacing Hawaiian lava, `Listen` Bach + WebAudio round, `World` Pont du Gard, `Story` Aesop + Milo Winter watercolor + `Pitcher`/`Brink` chips, and `Boat` Harbor Market with *Cedar Timber* `$3` and *Woven Rope* `$4` using wallet-independent spoken prompts), kept open-Cartridge `<header>` strictly `Back to wall` alone (Rule 7), and kept the `ʻŌlelo Hawaiʻi IPA` toggle inside `?lab=1` only.
   - Added repeatable `npm run wall:audio` (`scripts/build-wall-audio.mts`), updated `speechCacheKey` and `readCachedPhraseMp3` (`kernel/speech/google-cloud.ts`) to check `public/wall-audio/` before `.speech-cache/`, added `outputFileTracingIncludes: { "/api/speech/say": ["./public/wall-audio/*.mp3"] }` in `next.config.ts`, and pre-baked all `42` `en-US-Chirp3-HD-Sulafat` MP3 files (`2,437.9 KB` final total; one-time TTS spend across initial `8,124` chars + Fix Round 1 `867` chars = `~$0.27` at `$30/1M` list rate or `$0` within monthly free tier).
4. **Fix Round 1 (`bc60aba`, from Stop 2 *Your look* feedback):**
   - Added explicit `Content-Length`, `Accept-Ranges: bytes`, HTTP `206 Partial Content` (`Content-Range`), and `416` handling to `app/api/speech/say/route.ts`, plus exact `phrases[]` on `ReadableLine`.
   - Re-cropped `listen-bach-canon.webp` from portrait (`649×1000`) to a wide legible close-up (`1280×628`) and added inline click-to-zoom (`#visual-zoom-btn`, `Escape` collapse) on every Inquiry card image.
   - Removed the redundant status banner underneath `#clues` (`hideStatus()` on clue reveal), rewrote `Listen` Layer 2 in plain English (*"Why Rounds Sound Good Together"*) with a second WebAudio button **`Play a Clashing Tune`** beside **`Play Two-Voice Round`**, added automatic orphan MP3 pruning to `scripts/build-wall-audio.mts`, regenerated the 3 updated `Listen Layer 2` MP3s, and removed the 3 orphaned old MP3s.
   - Upgraded `judgeByWordRule` (`kernel/bridge/protocol.ts`) with contraction expansion, filler stop-word filtering (preserving negations), and light stemming paired with concise concept groups across all 11 Inquiry layers (`cartridges/wall-showcase.test.ts`).
5. **Fix Round 2 (`4459802`, from Fix Round 1 *Your look* feedback):**
   - Removed moving yellow `#ffe58f` `.phrase.active` Read-Along highlighting across all Cartridges and `KernelShell` so text stays completely still and calm like a printed page while `Sulafat` reads aloud.
   - Widened `.shell` in `app/kernel.module.css` from `max-width: 960px` to `width: 100%; max-width: 1200px;`.
   - Raised `.visual-img` default cap from `290px` to `520px` (responsive `360px` under `720px` width, with tighter `.visual-box` padding and full-width click-to-zoom).
   - Added validated `cartridge:resize` to `kernel/bridge/protocol.ts`, `ResizeObserver` on `.card` across all 6 Cartridges (measuring exact `.card` height so iframes grow and shrink cleanly), and dynamic `frameHeight` sizing (`320–2400 px`) in `KernelShell` to eliminate the fixed-`580px` inner scrollbar.
6. **Close records & board export (on Brandon's `/wwc:release` at `04:51`, `2026-12-08T04:51:10-10:00`):**
   - Ran `git pull --rebase origin phase-1-kernel` (already up to date).
   - Updated `docs/as-built.md`, `docs/decisions.md`, `docs/02-kernel-cartridge-contract.md`, `README.md`, and moved `"Wonder Wall preview showcase"` in `docs/board.md` from `building` to `on hold` (`8 Dec 2026`, Waiting on: `the next release`, pending the release push to `main`).
   - Rebuilt untracked `Quark Tutor board.html` via `npm run docs:board`.
   - Hard boundaries maintained throughout: `../quark` (Quark v1) and `.env.local` were never modified or printed; every `git add` named files explicitly; zero child names, zero secrets, and zero tracked PNGs.

## Code's checks

1. **Automated unit, route, showcase & protocol tests, typecheck & production build**
   - **Where:** Repo root (`phase-1-kernel` at `4459802`).
   - **Do:** Run `npm test`, `npm run typecheck`, and `npm run build`.
   - **See:** All 7 Vitest suites green (`cartridges/wall-showcase.test.ts` verifying all 6 images + Bach landscape dimensions + clean English + `vm.Script` syntax + CSP lock + zero `#ffe58f`/`.phrase.active` + `ResizeObserver` + `max-width: 1200px` + `max-height: 520px` + natural phrasings across all 11 layers + all 42 clips serving `200`/`206`/`416` with `X-Speech-Cache: HIT` under `NODE_ENV=production` with credentials unset), `0` TypeScript errors, `17/17` routes built cleanly.
   - **Pass:** `npm test` passed `7/7` files (`25/25` tests in `794 ms`); `npm run typecheck` passed (`0` errors); `npm run build` compiled in `377 ms` and built `17/17` routes.

2. **`npm run wall:audio` synthesis, pruning & idempotency**
   - **Where:** Repo root (`scripts/build-wall-audio.mts`).
   - **Do:** Run `npm run wall:audio` initially, re-run for idempotency, and re-run after rewriting `Listen` Layer 2.
   - **See:** Idempotent re-run reported `42 already on disk, 0 synthesized, $0.0000`; Fix Round 1 run synthesized only the `3` changed `Listen Layer 2` clips (`867` chars, `~$0.026` list rate) and pruned the `3` old orphans (`42` files, `2,437.9 KB`).
   - **Pass:** Exact `42/42` MP3 coverage with zero orphans.

3. **Live production server (`npm run start`, `NODE_ENV=production`) HTTP `200` / `206` & cost-guard checks**
   - **Where:** `http://localhost:3000`.
   - **Do:** Fetch `/wall`, `/api/speech/status`, all 6 `/wall-media/*.webp`, all `42` `/api/speech/say` clips (both `200` and `Range: bytes=0-1023` `206`), an unbaked lab Hawaiian sentence, and an unapproved phrase.
   - **See:** `/wall` `200` (`#f4f0e6`); `/api/speech/status` `200` (`cloudSpeechAllowed: false`); all 6 WebPs `200` `image/webp`; `42/42` HTTP `200` (`Accept-Ranges: bytes`, `X-Speech-Cache: HIT`) and `42/42` HTTP `206 Partial Content` (exact `Content-Range`, `1,024` bytes); unbaked lab phrase `503 PUBLIC_CLOUD_SPEECH_PAUSED`; unapproved phrase `404`.
   - **Pass:** All live endpoints passed.

4. **Live Chromium layout, large artwork, zoom resize, Rule 7 & calm unhighlighted playback**
   - **Where:** `http://localhost:3000/wall` at `1366×960` on rebuilt `npm run start` (`NODE_ENV=production`).
   - **Do:** Open `Wonder`, `World` (click `"Read it to me"` and `"Stop"`), `Look` (initial → click-to-zoom → shrink), `Listen`, and `Boat`; inspect rendered iframe & `.visual-img` `boundingBox()`, `/api/speech/say` response, `.phrase.active` count during playback, and console errors.
   - **See:**
     - `Wonder`: iframe `1196×844 px`, JWST mirror `795×520 px`.
     - `World`: iframe `1196×832 px`, *Pont du Gard* `1112×455 px`; *"Read it to me"* returned HTTP `206` (`X-Speech-Cache: HIT`, `Content-Length: 194592`), button showed `Stop`, `.phrase.active` count = `0`, stopped cleanly.
     - `Look`: iframe `1196×871 px` (`796×520 px`) → zoomed `1196×1077 px` (`1112×726 px`) → shrunk `1196×871 px` (`796×520 px`).
     - `Listen`: iframe `1196×901 px`, Bach BWV 1087 close-up `1060×520 px`.
     - `Boat`: iframe `1196×387 px` (compact, zero trapped scrollbar).
     - `0` console errors; local gitignored screenshots inspected (`docs/reports/2026-12-07-wall-showcase/world-calm-playback.png`, `look-large.png`, `listen-large.png`, `boat-compact.png`).
   - **Pass:** All checks passed live (`0` console errors).

5. **Public repository hygiene & board export**
   - **Where:** Git index, working tree, and `npm run docs:board`.
   - **Do:** Run `git ls-files "*.png"`, verify zero child names/secrets and `../quark` untouched, and run `npm run docs:board`.
   - **See:** `git ls-files "*.png"` empty; `docs/reports/**/*.png` gitignored; `../quark` untouched; `npm run docs:board` wrote `Quark Tutor board.html` (`242 KB, GTD shape`; `In hand 1 · Next 0 · Projects 6 · Waiting on 0 · Inbox 0 · Someday 1 · Side projects 0 · Live lately 2 · Bugs 1`).
   - **Pass:** Clean.

## Brandon's look
- **Round 1 (initial Stop 2):** Failed on 4 items reported by Brandon — (1) frozen yellow Read-Along highlighting (`audio.duration === Infinity` without `Content-Length`/byte ranges); (2) portrait Bach sheet music on `Listen` squeezed into `290px` was too tiny and unreadable, plus wanted click-to-zoom on card images; (3) music-theory jargon in `Listen` Layer 2 and confusing status banner underneath `#clues`; (4) `$0` word-rule matcher rejected natural human phrasing. Fixed in Fix Round 1 (`bc60aba`).
- **Round 2 (Fix Round 1 Stop 2):** Failed on 4 items reported by Brandon (three hardcoded size caps plus direct reader feedback) — (1) remove moving yellow `#ffe58f` Read-Along highlighting (real kid feedback: distracting and unwanted — keep text calm like a printed page); (2) widen `.shell` beyond `960px`; (3) show artwork large by default instead of `290px` thumbnails; (4) eliminate the trapped fixed-`580px` inner iframe scrollbar via `ResizeObserver` / `cartridge:resize`. Fixed in Fix Round 2 (`4459802`).
- **Round 3 (Fix Round 2 Stop 2):** `"/wwc:release"` at *Your look*, `04:51` (`2026-12-08T04:51:10-10:00`): **checks 1 to 3 passed** (calm unhighlighted reading, wide `1200px` screen & large `520px` immediate artwork + click-to-zoom, and zero trapped inner iframe scrollbar across Inquiry cards and `Boat`).

## Found, not built
- `google-auth-library` v11 logs a deprecation notice during `npm run wall:audio` (`The keyFilename option is deprecated. Please use the auth object constructor instead.`) from `new GoogleAuth({ keyFile: named })` in `kernel/speech/google-cloud.ts` — nothing breaks for users.
- `app/kernel-shell.tsx` already omitted the Hawaiian IPA pill from the default `/wall` voice bar (only the unused `.ipaToggle` class remained in CSS); wired the checkbox cleanly inside `?lab=1` — nothing breaks for users.
- Next.js `next start` converts `200` Route Handler responses to `transfer-encoding: chunked` while preserving `Accept-Ranges: bytes` and `Content-Range` on `206 Partial Content` responses (which Chrome/Safari `<audio>` requests automatically) — nothing breaks for users.

## Not done
- None. Every check in the brief and Fix Rounds 1 & 2 was completed (physical iPad verification noted under *Couldn't check*).

## What is on live
- Public GitHub repository `https://github.com/quark-tutor/quark-tutor` (`PUBLIC`) currently has `main` at `b019812` (public website framework).
- Working branch `phase-1-kernel` carries the closed Wonder Wall preview showcase slice (`public/wall-media/`, `public/wall-audio/`, same-origin sandbox CSP, auto-sized calm cards, forgiving preview matcher, and close records), ready to fast-forward to `main` on Brandon's release `"go"`.
- No Vercel deployment, GoDaddy DNS record, Supabase database, Cloudflare R2 bucket, or Quark v1 (`../quark`) file or database was touched.
