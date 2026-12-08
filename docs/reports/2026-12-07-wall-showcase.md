# Stop 1: Wonder Wall preview showcase (real public-domain images and pre-baked reading voice)

**Brief:** `docs/wall-showcase-slice.md`
**Date:** 7 December 2026
**Size clock started:** `2026-12-07 14:26:58 -10:00` (brief size: `a slice` / 8 hours)

---

## Where the job stands

- **Branch:** `phase-1-kernel` (matches brief and `CLAUDE.md`; finished branch is `main`).
- **Working tree (`git status --short`):** Three modified tracked docs (`docs/board.md`, `docs/bugs.md`, `docs/decisions.md`) and one untracked brief (`docs/wall-showcase-slice.md`) from the planning chat, matching the brief. `../quark` (Quark v1 live) untouched.
- **Board (`docs/board.md`, GTD shape):** `"Wonder Wall preview showcase"` is at `next` (the top and only row in `next`, under project *The public website (quarktutor.org)*; its dependency *"Public mission & living research website framework"* is `live`). **Zero other rows are in hand.**
- **Local Google TTS credentials:** `hasGoogleCredentials()` returned `true` (boolean check via `kernel/speech/google-cloud.ts`; `.env.local` never read directly or printed).
- **Stops & deny-list check:**
  - **Stop 1 (this stop):** Direction check before writing code, downloading public-domain images, or running the one-time local `Sulafat` TTS synthesis. Passes the stop test.
  - **Stop 2 (*Your look* → the plate):** Under 10 minutes; 4 standalone checks for Brandon on `http://localhost:3000/wall` covering artwork/photos & attribution, `Sulafat` read-along voice quality, `Boat` clean-English crate mechanics, and distraction-free kid screen chrome. Passes the stop test. No separate *First touch* stop needed because `/wall` already exists.
  - **Risky steps & deny list:** No live database, no `supabase` commands, no `stripe`, no force push, no secrets or `.env.local` in shell commands, and `../quark` is untouched. Only API spend is one-time local Google Cloud Chirp 3 HD synthesis (well below the `$25` cap; exact estimate below). Nothing between `go` and the plate requires Brandon's hands.

---

## One-page design

### 1. Six `/wall` sample tiles, verified public-domain / CC0 images, and target sizes

Every Inquiry tile (plus `Look`'s related branch) renders a curated retina WebP stored locally in `public/wall-media/` (~`80–200 KB` each, ~`0.8 MB` total across 6 files, zero third-party image requests at runtime) with a quiet single-line `<figcaption>` naming the work, source, and license:

| Tile | Topic (clean English) | Public-domain / CC0 image file & source | License | Target file & size |
| :--- | :--- | :--- | :--- | :--- |
| **`Look`** | Raphael's *The School of Athens* (linear perspective & vanishing point between Plato and Aristotle, Layers 1–2) | Wikimedia Commons `File:Raphael School of Athens.jpg` (`3697×2414`, Raphael, 1509–1511, Apostolic Palace) | Public Domain | `public/wall-media/look-school-of-athens.webp` (`~140–200 KB`) |
| **`Look` (related branch)** | Hokusai's *The Great Wave off Kanagawa* (framing distant Mount Fuji inside a towering wave, Layer 1) | Wikimedia Commons `File:...Under the Wave off Kanagawa...MET DP141067.jpg` (`2000×1350`, Katsushika Hokusai, c. 1830–32, Metropolitan Museum of Art Open Access) | CC0 1.0 | `public/wall-media/look-great-wave.webp` (`~110–180 KB`) |
| **`Wonder`** | NASA's *James Webb Space Telescope* 18-segment folding gold primary mirror (origami deployment & infrared gold coating, Layers 1–2; replaces Hawaiian lava card) | Wikimedia Commons `File:James Webb Space Telescope Mirror Seen in Full Bloom (33433274343).jpg` (`3300×2159`, NASA Goddard Space Flight Center) | Public Domain (NASA) | `public/wall-media/wonder-jwst-mirror.webp` (`~130–200 KB`) |
| **`Listen`** | J.S. Bach's puzzle-canon craft paired with the interactive WebAudio two-voice round player (Layers 1–2) | Wikimedia Commons `File:Verschiedene Canones BWV 1087.JPG` (`2400×3700`, J.S. Bach autograph manuscript, 1747–48) | Public Domain | `public/wall-media/listen-bach-canon.webp` (`~110–180 KB`) |
| **`World`** | Roman *Pont du Gard* aqueduct in southern France (gravity-fed water across three tiers of mortarless cut stone arches, Layers 1–2; replaces Polynesian wayfinding sample) | Wikimedia Commons `File:Pont du Gard, France.jpg` (`15578×6368`, Pierre Blaché; verified backup `File:Pont du Gard from river.jpg`, PD) | CC0 1.0 (or PD backup) | `public/wall-media/world-pont-du-gard.webp` (`~130–200 KB`) |
| **`Story`** | Aesop's *The Crow and the Pitcher* (Layers 1–2 + `Pitcher` and `Brink` vocabulary chips) | Milo Winter 1919 watercolor from *The Aesop for Children* (Rand McNally; check Library of Congress / Internet Archive for sharper 1919 scan first, fallback Wikimedia Commons `File:The Crow and the Pitcher - Project Gutenberg etext 19994.jpg`) | Public Domain | `public/wall-media/story-crow-pitcher.webp` (`~80–150 KB`) |
| **`Boat`** | Harbor Market multiplication (`3s & 4s`) in clean English: **Cedar Timber** (`$3` a crate, `2–6` crates) and **Woven Rope** (`$4` a crate, `2–5` crates), preserving exact crate-counting UI | Keeps interactive crate visuals (no external image needed); replaces `Kalo`, `ʻUala`, `Hilo`, and `Kawaihae` | Local UI | — |

### 2. Null-origin sandbox CSP & `mediaOrigin` bridge (`KernelShell` + `protocol.ts` + `wall-cartridges.ts`)

- `<iframe sandbox="allow-scripts">` keeps its opaque `null` origin (`allow-same-origin` is **never** added).
- `KernelBootPayload` in `kernel/bridge/protocol.ts` adds optional `mediaOrigin?: string`. `assertPrivacySafeBoot` validates that any supplied `mediaOrigin` is strictly a bare `http:` or `https:` origin (`new URL(origin).origin === origin`, zero path/query/userinfo and zero child PII).
- `cartridges/wall-cartridges.ts` exports `injectMediaOriginCsp(srcDoc, mediaOrigin)`, which validates `mediaOrigin` and replaces the default `img-src data:;` directive in the `srcDoc` CSP `<meta>` tag with `img-src ${origin} data:;` while keeping `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none';` intact. Wildcard or external origins are never permitted.
- `KernelShell` captures `window.location.origin` on client mount, injects it into `srcDoc` via `injectMediaOriginCsp`, and sends `mediaOrigin` inside `kernel:boot`.
- Inside each Inquiry Cartridge, images render cleanly once `kernel:boot` supplies `mediaOrigin`, resolving `media.src` (`/wall-media/...`) as `mediaOrigin + media.src` with `referrerpolicy="no-referrer"` (avoiding broken relative loads against `about:srcdoc` before boot and keeping every external domain 100% blocked by browser CSP).
- Media stays visible on both Layer 1 and Layer 2 (and switches to `relatedUnit.media` when branching to *The Great Wave*), and `.sandboxFrame` height adjusts comfortably (e.g., `560px`) so the image, attribution, text, and question read without feeling cramped.

### 3. Pre-baked static `Sulafat` MP3 audio (`public/wall-audio/`) & `$0` production playback

- **Single source of truth:** `cartridges/wall-cartridges.ts` exports `BOAT_GOODS` and `collectWallSpeakableLines()`, shared by `kernel/speech/allowlist.ts`, `scripts/build-wall-audio.mts` (`npm run wall:audio`), and Vitest.
- **Exact clip count (`42` static `en-US-Chirp3-HD-Sulafat` MP3 files):**
  - `Look`: `3` layers (Layer 1, Layer 2, related *The Great Wave* Layer 1) × (`1` `card.read` + `2` `card.hint.*`) = **`9` clips**
  - `Wonder` (JWST): `2` layers × `3` = **`6` clips**
  - `Listen` (Bach canon & round): `2` layers × `3` = **`6` clips**
  - `World` (*Pont du Gard*): `2` layers × `3` = **`6` clips**
  - `Story` (*The Crow and the Pitcher*): `2` layers × `3` = **`6` clips**
  - `Boat` (Harbor Market, wallet-independent spoken prompt `"Buy N crates of <Good> at $<P> each. Tell the trader what you owe."` plus `kernel:readProgress` yellow highlight): `5` Cedar Timber slider counts (`2..6`) + `4` Woven Rope slider counts (`2..5`) = **`9` clips**
  - **Total:** **`42` MP3 files** (~`6,000–6,500` characters; ~`1.4 MB` total on disk).
- **Estimated one-time TTS spend:** At Google Cloud Chirp 3 HD list price (`$30` per 1M characters), `~6,300` characters is **`~$0.19` full list rate** (or **`$0.00`** if covered by Google Cloud's 1M-character monthly free tier) — slightly above the brief's rough `< $0.05` note, and far below the `$25` guard.
- **Production `$0` hit guarantee:**
  - `speechCacheKey` normalizes `effectiveIpa = useHawaiianIpa && replacements.length > 0` so clean-English showcase clips map to one single `<hash>.mp3` whether `?ipa=1`, `?ipa=0`, or omitted (while Hawaiian lab sentences still keep distinct IPA ON / OFF cache keys).
  - `readCachedPhraseMp3` in `kernel/speech/google-cloud.ts` checks `public/wall-audio/<hash>.mp3` first (before `.speech-cache/<hash>.mp3`), so `/api/speech/say` serves every clip with HTTP `200` and `X-Speech-Cache: HIT` **before** `checkLiveCloudSpeechGuard()` runs under `NODE_ENV=production`.
  - `next.config.ts` adds `outputFileTracingIncludes: { "/api/speech/say": ["./public/wall-audio/*.mp3"] }` so future Vercel deployments bundle all static MP3s into the route trace automatically.
- **Clean kid/preview voice bar:** `app/kernel-shell.tsx` already keeps the default voice bar on `/wall` to `Read it to me` alone (zero Hawaiian IPA pill); we will add the `ʻŌlelo Hawaiʻi IPA` toggle checkbox inside `?lab=1` only so lab testing still works while the default kid screen stays distraction-free.

---

## Decisions made from the brief and records (no open blockers)

1. **Image persistence on Layer 2 & related branch:** Keep the unit's artwork/photo visible on Layer 2 (not only Layer 1) and render Hokusai's *The Great Wave* when branching into `Look`'s related unit so every question refers to a visible image.
2. **Boat clean-English goods:** Use **Cedar Timber** (`$3` a crate, `2–6` crates) and **Woven Rope** (`$4` a crate, `2–5` crates), with wallet-independent spoken prompts (`"Buy N crates of ... Tell the trader what you owe."`) so all 9 slider states are 100% pre-baked.
3. **One-time TTS spend note:** Pre-baking all `42` `card.read` + `card.hint.*` + `Boat` lines totals ~`6,300` characters (`~$0.19` at full `$30/1M` Chirp 3 HD list rate, or `$0.00` within the monthly 1M free tier), well below `$25`.
4. **On `go` first commit:** Pull/rebase `origin/phase-1-kernel` (`--autostash`), move `"Wonder Wall preview showcase"` to `building` at the top of `docs/board.md` (`7 Dec 2026`), and commit explicitly by name: `docs/board.md`, `docs/decisions.md`, `docs/bugs.md`, `docs/wall-showcase-slice.md`, and `docs/reports/2026-12-07-wall-showcase.md`.

**Reply `go` to take all of these.**


---

# Stop 2: Your look

**Date:** 7 December 2026
**Go time:** `2026-12-07 15:11:14 -10:00` (`phase-1-kernel` at `579256e`)
**Live preview server running:** `http://localhost:3000/wall` (`npm run start`, `NODE_ENV=production`)

## Couldn't check
- **Live Chrome DOM, in-iframe `naturalWidth > 0`, browser-side CSP blocking, live audio playback, and verification screenshots:** Chrome DevTools was not connected when the browser verifier attempted to open Chrome (`Could not connect to Chrome. Cause: ENOENT: no such file or directory, open 'C:\Users\BrandonReisen\AppData\Local\Google\Chrome\User Data\DevToolsActivePort'`). Because Chrome alone is never an emergency stop, all other checks ran by script against the live `http://localhost:3000` production server, all 6 WebP images were visually inspected directly from disk, and live in-browser rendering/playback is covered directly by Brandon's checks 1–4 below.

## What was done
1. **Pull & Stop 1 commit (`db28699`):** Ran `git pull --rebase --autostash origin phase-1-kernel` (already up to date), moved `"Wonder Wall preview showcase"` to `building` at the top of `docs/board.md`, and committed `docs/board.md`, `docs/decisions.md`, `docs/bugs.md`, `docs/wall-showcase-slice.md`, and `docs/reports/2026-12-07-wall-showcase.md` explicitly by name.
2. **Six verified public-domain / CC0 WebP assets (`public/wall-media/`, `955 KB` total):**
   - `look-school-of-athens.webp` (`1280×836`, `201 KB`) — Raphael, *The School of Athens* (1509–1511), Apostolic Palace, Vatican · Wikimedia Commons (`Public Domain`).
   - `look-great-wave.webp` (`1280×864`, `163 KB`) — Katsushika Hokusai, *Under the Wave off Kanagawa* (c. 1830–1832), Metropolitan Museum of Art Open Access (`CC0 1.0 Public Domain`).
   - `wonder-jwst-mirror.webp` (`1280×837`, `192 KB`) — NASA's *James Webb Space Telescope* 18-segment gold primary mirror in the Goddard cleanroom, NASA Goddard Space Flight Center · Wikimedia Commons (`Public Domain`).
   - `listen-bach-canon.webp` (`649×1000`, `164 KB`) — Johann Sebastian Bach, *Verschiedene Canones* (BWV 1087, autograph manuscript, 1747–1748), Bibliothèque nationale de France · Wikimedia Commons (`Public Domain`).
   - `world-pont-du-gard.webp` (`1360×556`, `186 KB`) — *The Pont du Gard* Roman aqueduct (1st century CE), southern France, photo by Pierre Blaché · Wikimedia Commons (`CC0 1.0 Public Domain`).
   - `story-crow-pitcher.webp` (`355×441`, `49 KB`) — Milo Winter, *The Crow and the Pitcher*, from *The Aesop for Children* (1919), Project Gutenberg #19994 · Wikimedia Commons (`Public Domain`).
3. **Null-origin sandbox CSP & `mediaOrigin` bridge (`kernel/bridge/protocol.ts`, `cartridges/wall-cartridges.ts`, `app/kernel-shell.tsx`, `app/kernel.module.css`):**
   - Kept `<iframe sandbox="allow-scripts">` null-origin (`allow-same-origin` never added) and `connect-src 'none'` intact.
   - Added optional `mediaOrigin?: string` to `KernelBootPayload` with strict `http:`/`https:` bare-origin validation in `normalizeMediaOrigin` / `assertPrivacySafeBoot`.
   - Added `injectMediaOriginCsp(srcDoc, mediaOrigin)` to inject `img-src ${origin} data:;` into the `srcDoc` CSP meta tag (rejecting wildcards, paths, or malformed values), resolved `/wall-media/...` strictly against `mediaOrigin` after `kernel:boot` with `referrerpolicy="no-referrer"`, avoided image DOM rebuilds during Read-Along ticks, rendered quiet `<figcaption>` source + license attribution on Layers 1–2 and `Look`'s related *Great Wave* branch, and sized `.sandboxFrame` to `580px`.
4. **Clean-English showcase cards & `Boat` Harbor Market (`cartridges/wall-cartridges.ts`, `kernel/speech/allowlist.ts`, `app/kernel-shell.tsx`):**
   - Replaced the Hawaiian lava `Wonder` card with the JWST folding gold mirror, updated `Look` to *The School of Athens* (+ *The Great Wave* related branch), paired `Listen` with Bach's BWV 1087 puzzle-canon manuscript + WebAudio two-voice round, updated `World` to the Roman *Pont du Gard* aqueduct, added Milo Winter's watercolor to `Story` (keeping `Pitcher` and `Brink` vocab chips), and updated `Boat` to clean-English *Cedar Timber* (`$3`, `2–6` crates) and *Woven Rope* (`$4`, `2–5` crates) with wallet-independent spoken prompts and `kernel:readProgress` yellow highlighting.
   - Kept open-Cartridge `<header>` strictly `Back to wall` alone (Rule 7) and kept the default `/wall` voice bar to `Read it to me` alone, placing the `ʻŌlelo Hawaiʻi IPA SSML (lab)` toggle inside `?lab=1` only.
5. **Pre-baked static `Sulafat` MP3s & `$0` production playback (`scripts/build-wall-audio.mts`, `package.json`, `kernel/speech/google-cloud.ts`, `next.config.ts`):**
   - Added repeatable `npm run wall:audio` (`scripts/build-wall-audio.mts`) reading `collectWallSpeakableLines()` and synthesized all `42` `en-US-Chirp3-HD-Sulafat` clips into `public/wall-audio/` (`8,124` chars, `~$0.2437` at `$30/1M` full list rate / `$0` within monthly free tier, `2,352.1 KB` total on disk).
   - Updated `speechCacheKey` so clean-English text maps to one canonical hash regardless of `?ipa=1` or `?ipa=0`, updated `readCachedPhraseMp3` to check `public/wall-audio/` before `.speech-cache/`, and added `outputFileTracingIncludes: { "/api/speech/say": ["./public/wall-audio/*.mp3"] }` in `next.config.ts`.
   - Added `cartridges/wall-showcase.test.ts` and committed all 60 implementation + curated media/audio files explicitly by name (`579256e`).

## Code's checks

1. **Automated tests, typecheck & production build**
   - **Where:** Repo root (`phase-1-kernel`).
   - **Do:** Run `npm test`, `npm run typecheck`, and `npm run build`.
   - **See:** All Vitest files green (including `wall-showcase.test.ts` verifying all 6 images + attribution, clean English, CSP lock, and all 42 clips returning `200` `X-Speech-Cache: HIT` under `NODE_ENV=production` with credentials unset), `0` TypeScript errors, all routes compiled cleanly.
   - **Pass:** `npm test` passed `7/7` files (`24/24` tests in `530 ms`); `npm run typecheck` passed (`0` errors); `npm run build` compiled in `412 ms` and generated `17/17` routes cleanly.

2. **`npm run wall:audio` idempotency**
   - **Where:** Repo root after initial synthesis.
   - **Do:** Run `npm run wall:audio` a second time.
   - **See:** `42` already on disk, `0` synthesized, `$0.0000` new API spend.
   - **Pass:** Printed `42 clips ready (42 already on disk, 0 reused from local cache, 0 synthesized via en-US-Chirp3-HD-Sulafat)`, `new API chars: 0, ~$0.0000`.

3. **Live production server (`http://localhost:3000`, `NODE_ENV=production`) media, audio & cost-guard checks**
   - **Where:** Running `npm run start` (`next start`) on `http://localhost:3000`.
   - **Do:** Fetch `/wall`, `/api/speech/status`, all 6 `/wall-media/*.webp` URLs, all 42 `/api/speech/say` clips (for both `ipa=1` and `ipa=0`), one unbaked lab Hawaiian sentence, and one unapproved phrase.
   - **See:** `/wall` `200` (`#f4f0e6`, `Wonder Wall`); `/api/speech/status` `200` (`cloudSpeechAllowed: false`); all 6 WebPs `200` `image/webp`; all `84/84` showcase audio requests `200` `audio/mpeg` `X-Speech-Cache: HIT`; unbaked lab sentence `503 PUBLIC_CLOUD_SPEECH_PAUSED`; unapproved phrase `404`.
   - **Pass:** Every endpoint returned the exact expected status, content type, and cache header (`84/84` production `HIT`s totaling `2,352 KB` across 42 unique clips).

4. **Embedded iframe script syntax, CSP meta tags, image inspection & repo hygiene**
   - **Where:** `WALL_CARTRIDGES`, `public/wall-media/*.webp`, and git index.
   - **Do:** Parse all 6 `<script>` bodies via Node `vm.Script`, verify injected CSP strings, verify `0` Hawaiian IPA triggers across all 42 lines, visually inspect all 6 WebPs on disk, and verify `git ls-files "*.png"` and `../quark`.
   - **See:** Zero syntax errors, `img-src http://localhost:3000 data:; connect-src 'none';` on all 6, `0` Hawaiian IPA triggers, all 6 images sharp and authentic, zero tracked PNGs, `../quark` untouched.
   - **Pass:** All checks passed cleanly.

## Found, not built
- `google-auth-library` v11 logs a deprecation notice during `npm run wall:audio` (`The keyFilename option is deprecated. Please use the auth object constructor instead.`) from `new GoogleAuth({ keyFile: named })` in `kernel/speech/google-cloud.ts` — nothing breaks for users.
- `app/kernel-shell.tsx` already omitted the Hawaiian IPA pill from the default `/wall` voice bar (only the unused `.ipaToggle` class remained in CSS); wired the checkbox cleanly inside `?lab=1` — nothing breaks for users.

## Your look

Estimated time: **5 minutes** (production server is running now at `http://localhost:3000/wall`).

1. **Priceless art & photography (`Look`, `Wonder`, `World`, `Story`, `Listen`):** Open `http://localhost:3000/wall` and click into each Inquiry tile (and optionally answer `Look` Layers 1–2 to branch into Hokusai's *The Great Wave*) — do the images load crisply inside each card with clean source and license attribution (also confirming live in-iframe rendering since Chrome DevTools was disconnected), and do they feel worthy of showing a parent what Quark is built for? **Pass □ Fail □ — if fail, what you saw**
2. **Real reading voice (`Read it to me`):** On `http://localhost:3000/wall`, click *"Read it to me"* on `Wonder` (James Webb mirror), `Look` (*The School of Athens*), and `World` (*Pont du Gard*) — does `Sulafat` read every word smoothly and naturally with yellow phrase highlighting and zero butchered words? **Pass □ Fail □ — if fail, what you saw**
3. **Harbor Market (`Boat`):** Open `Boat` on `http://localhost:3000/wall`, move the crate slider (and try switching between *Cedar Timber* and *Woven Rope*), and click *"Read it to me"* — does the clean-English trade prompt read cleanly and do the visual crate-counting mechanics still work? **Pass □ Fail □ — if fail, what you saw**
4. **Distraction-free kid screen:** While any Cartridge is open on `http://localhost:3000/wall`, is the top bar still strictly `Back to wall` alone and is the voice bar clean (with the Hawaiian IPA engineering checkbox only inside `http://localhost:3000/wall?lab=1`)? **Pass □ Fail □ — if fail, what you saw**

At the last stop, type `/wwc:close` to close and hold, or `/wwc:release` to close and release — either, typed clean, is your go for the look; name a failure without it.


---

# Stop 2 (Fix round 1): Your look

**Date:** 7 December 2026
**Commit:** `bc60aba` on `phase-1-kernel`
**Live preview server running:** `http://localhost:3000/wall` (`npm run start`, `NODE_ENV=production`)

## Couldn't check
- **Remaining live browser clicks on `Listen`, `Look`, `Wonder`, `Story`, and `Boat` after `World` verified:** The `webview_browser` runner became permanently unresponsive (`webview_browser script request failed: OP_TIMEOUT`) after the first verifier opened a temporary `/api/speech/say` audio tab while checking `World`, and a second browser verifier hit the same wedged runtime (`webview_browser script request failed: OP_TIMEOUT` on every call including `return { ok: true }`). Before `OP_TIMEOUT`, the first verifier **did** verify live on `http://localhost:3000/wall` (`World` — *The Pont du Gard*, `0` console errors, local gitignored screenshot `docs/reports/2026-12-07-wall-showcase/world-read-along.png`) that `/api/speech/say` returned `206` (`Accept-Ranges: bytes`, `Content-Range: bytes 0-194591/194592`, `X-Speech-Cache: HIT`) and yellow Read-Along highlighting genuinely advanced across sentences `0 → 1 → 2` during playback. All remaining tiles' live HTTP `200`/`206` audio responses, cropped Bach WebP dimensions, iframe script syntax, and natural-phrasing answer matching were verified by script and Vitest; live interactive clicks on `Listen` (`Play a Clashing Tune`, click-to-zoom, clean clues) and the other tiles are covered by Brandon's checks 1–4 below.

## What was done (Fix round 1)
1. **Fixed frozen yellow Read-Along highlighting (`app/api/speech/say/route.ts`, `kernel/bridge/protocol.ts`, `cartridges/wall-cartridges.ts`, `app/kernel-shell.tsx`):**
   - Added explicit `Content-Length`, `Accept-Ranges: bytes`, full HTTP `206 Partial Content` (`Content-Range`) byte-range handling, and `416` out-of-range responses to `/api/speech/say` so Chrome/Safari receive exact byte lengths and finite `audio.duration`.
   - Added optional `phrases?: string[]` to `ReadableLine` (`protocol.ts`), emitted exact `[...L.phrases, L.question]` from Inquiry Cartridges and `[p0, p1]` from `Boat`, and updated `KernelShell` to use `lineObj.phrases` directly with `onloadedmetadata` / `ondurationchange` / `ontimeupdate` listeners, a `seekable.end(0)` fallback, sentence-pause weighting, and the end-of-track `findIndex === -1` guard.
2. **Zoomed Bach's sheet music on `Listen` + click-to-zoom on all card images (`public/wall-media/listen-bach-canon.webp`, `cartridges/wall-cartridges.ts`):**
   - Re-cropped Wikimedia Commons `File:Verschiedene Canones BWV 1087.JPG` (`2400×3700`) into a crisp wide landscape close-up (`1280×628`, `168 KB`) framing Bach's handwritten title, signature (*"von J. S. Bach"*), and opening Canons 1–6 across the full card width.
   - Added click/tap-to-zoom (`#visual-zoom-btn`, `.visual-box.zoomed`, plus `Escape` key collapse and `"Click image to zoom"` / `"Click image to shrink"` caption cue) on every Inquiry Cartridge image without tearing down the image during Read-Along ticks.
3. **Plain-English `Listen` Layer 2 with audible clash comparison + clean clue box (`cartridges/wall-cartridges.ts`, `scripts/build-wall-audio.mts`, `public/wall-audio/`):**
   - Removed the misdirected status banner (`"Here's a clue to look closer."` / `"check the clue below"`) underneath `#clues`; revealing Clue 1 or Clue 2 now hides `#status-msg` so the clue box speaks for itself (keeping `#status-msg` only for `"Have a guess first..."`, `"That's it!..."`, parent handoff, and `Story` vocab chips).
   - Rewrote `Listen` Layer 2 (*"Why Rounds Sound Good Together"*) in plain English with zero `"measure one / measure two / chord family"` jargon, added a second WebAudio button **`Play a Clashing Tune`** beside **`Play Two-Voice Round`** on Layer 2 (an ordinary C-major melody overlapped `0.9s` later so every overlapping pair clashes in minor/major seconds), updated `scripts/build-wall-audio.mts` to automatically prune orphan MP3s, and ran `npm run wall:audio` (synthesizing the `3` updated `Listen Layer 2` MP3 clips for `867` chars / `~$0.026` list rate and pruning the `3` old orphan clips — `42` files, `2,437.9 KB` total).
4. **Forgiving `$0` static preview answer matcher (`kernel/bridge/protocol.ts`, `cartridges/wall-cartridges.ts`, `kernel/bridge/protocol.test.ts`, `cartridges/wall-showcase.test.ts`):**
   - Upgraded `judgeByWordRule` with contraction expansion (`can't` → `cannot`, `don't` → `do not`, etc.), filler stop-word filtering (preserving negations), and light morphological stemming (`clashes`/`clashing` → `clash`, `folds` → `fold`, `pebbles` → `pebbl`, etc.) without substring false positives.
   - Rebuilt `accepted` lists across all 11 Inquiry layers around concise keyword/concept groups and added automated tests covering natural human phrasings and wrong-answer rejections across every tile (`bc60aba`).

## Code's checks (Fix round 1)

1. **Automated tests, typecheck & production build**
   - **Where:** Repo root (`phase-1-kernel` at `bc60aba`).
   - **Do:** Run `npm test`, `npm run typecheck`, and `npm run build`.
   - **See:** All 7 Vitest suites green (including `200`/`206`/`416` byte-range tests, Bach landscape aspect check, `vm.Script` syntax check across all 6 Cartridges, clean clue/jargon checks, and natural-phrasing + wrong-answer tests across all 11 Inquiry layers), `0` TypeScript errors, `17/17` routes built cleanly.
   - **Pass:** `npm test` passed `7/7` files (`25/25` tests in `589 ms`); `npm run typecheck` passed (`0` errors); `npm run build` compiled in `352 ms` and generated `17/17` routes.

2. **Live browser Read-Along progression (`World` — *The Pont du Gard*)**
   - **Where:** `http://localhost:3000/wall` → `World` tile on rebuilt `npm run start` (`NODE_ENV=production`).
   - **Do:** Click `World`, verify image render and Rule 7 chrome, click `Read it to me`, inspect `/api/speech/say` headers, and sample `.phrase.active` over time during playback.
   - **See:** Pont du Gard rendered at `709 × 290 px` inside `<iframe title="World" sandbox="allow-scripts">`; `/api/speech/say` returned HTTP `206` (`Accept-Ranges: bytes`, `Content-Range: bytes 0-194591/194592`, `X-Speech-Cache: HIT`); `.phrase.active` advanced live from phrase `0` (`406 ms`) → phrase `1` (`13,073 ms`) → phrase `2` and returned cleanly to idle; `0` console errors; local gitignored screenshot inspected (`docs/reports/2026-12-07-wall-showcase/world-read-along.png`).
   - **Pass:** Confirmed live in Chromium.

3. **Live production server HTTP `200` + `206` byte-range & cropped media checks**
   - **Where:** Running rebuilt `npm run start` at `http://localhost:3000`.
   - **Do:** Fetch `/wall-media/listen-bach-canon.webp` and request all `42` showcase clips via `/api/speech/say` both without `Range` (`200`) and with `Range: bytes=0-1023` (`206`).
   - **See:** `listen-bach-canon.webp` `200` `image/webp` (`172,058` bytes, visually verified `1280×628`); `42/42` HTTP `200` (`Accept-Ranges: bytes`, `X-Speech-Cache: HIT`) and `42/42` HTTP `206 Partial Content` (exact `Content-Range: bytes 0-1023/<total>`, exact `1,024` bytes).
   - **Pass:** `42/42` `200` and `42/42` `206` passed cleanly.

## Your look (Fix round 1)

Estimated time: **5 minutes** (rebuilt production server is running now at `http://localhost:3000/wall`).

1. **Advancing yellow Read-Along highlighting (`World` — *Pont du Gard* + any other card):** Open `http://localhost:3000/wall`, click `World` (or `Look` / `Wonder`), and click *"Read it to me"* — does the yellow highlight now advance smoothly sentence by sentence all the way into the question box as `Sulafat` reads? **Pass □ Fail □ — if fail, what you saw**
2. **Bach close-up & click-to-zoom (`Listen` + any artwork card):** Open `Listen` on `http://localhost:3000/wall` — is Bach's handwritten title and opening music readable across the card width, and does clicking/tapping any card image smoothly toggle an enlarged zoomed view inside the card? **Pass □ Fail □ — if fail, what you saw**
3. **Plain-English `Listen` Layer 2 (`Play a Clashing Tune`) & clean clues:** In `Listen` on `http://localhost:3000/wall`, submit one intentionally wrong guess to confirm Clue 1 appears cleanly with no confusing *"check the clue below"* box underneath it, then answer naturally (e.g. `"same tune starting later"`) and click *"Go deeper"* — do both *"Play Two-Voice Round"* and *"Play a Clashing Tune"* let you hear the contrast clearly, and does Layer 2 read in plain English with zero music-theory jargon? **Pass □ Fail □ — if fail, what you saw**
4. **Forgiving natural answers (`Listen` Layer 2, `World`, `Wonder`, `Look`, `Story`, `Boat`):** Try answering naturally in your own words across a couple of cards (e.g. `"the notes clash and sound bad"` on `Listen` Layer 2, `"water can't flow uphill"` on `World`, `"so it folds up to fit in the rocket"` on `Wonder`) — does the `$0` preview matcher accept natural phrasing cleanly while still keeping top/voice chrome distraction-free? **Pass □ Fail □ — if fail, what you saw**

At the last stop, type `/wwc:close` to close and hold, or `/wwc:release` to close and release — either, typed clean, is your go for the look; name a failure without it.


---

# Stop 2 (Fix round 2): Your look

**Date:** 7 December 2026
**Commit:** `4459802` on `phase-1-kernel`
**Live preview server running:** `http://localhost:3000/wall` (`npm run start`, `NODE_ENV=production`)

## Couldn't check
- **Physical iPad Safari portrait/landscape layout & audio unlock:** Verified live desktop rendering (`1366×960`) and CSS `@media (max-width: 720px)` rules, plus `/api/speech/say` `206` byte-range playback in Chromium, but did not test on a physical iPad screen.
- **Direct JS `img.naturalWidth` inside the browser sandbox:** The browser verifier sandbox does not support `page.evaluate`; image rendering was verified via rendered element `boundingBox()` (`795×520`, `1112×455`, `796×520`, `1060×520`), inspected screenshots, and `sharp` metadata + HTTP `200` checks.

## What was done (Fix round 2)
1. **Removed yellow Read-Along highlighting (`cartridges/wall-cartridges.ts`, `app/kernel-shell.tsx`, `cartridges/wall-showcase.test.ts`):**
   - Removed `.phrase.active` (`#ffe58f`) highlight styles and active-phrase DOM toggling across all Inquiry Cartridges and `Boat` so card text stays completely still and calm like a printed page while *"Read it to me"* / *"Stop"* plays `Sulafat` cleanly.
   - Simplified `toggleReadAlong` / `stopReadAlong` in `KernelShell` to play the continuous pre-baked MP3 cleanly without highlight churn (preserving `/api/speech/say` `206` byte-range responses and gesture-safe iPad audio unlock).
2. **Widened the Wonder Wall shell (`app/kernel.module.css`):**
   - Widened `.shell` from `max-width: 960px` to `width: 100%; max-width: 1200px; padding: 16px 20px;` for comfortable desktop and iPad display.
3. **Enlarged default artwork & photography (`cartridges/wall-cartridges.ts`):**
   - Raised `.visual-img` default cap from `max-height: 290px` to `max-height: 520px` (with `@media (max-width: 720px)` stepping cleanly to `360px`, avoiding `vh` units inside the auto-resizing iframe so there is zero resize feedback loop), tightened `.visual-box` and card padding (`padding: 6px 6px 8px`), and kept click-to-zoom (`max-height: none; width: 100%`) expanding cleanly to full card width.
4. **Eliminated the trapped fixed-580px inner iframe scrollbar (`kernel/bridge/protocol.ts`, `cartridges/wall-cartridges.ts`, `app/kernel-shell.tsx`, `app/kernel.module.css`):**
   - Added `cartridge:resize` (`{ height: number }`) to `CartridgeToKernelMessage` and strict finite-positive validation in `isCartridgeMessage`.
   - Added `ResizeObserver` on `.card` (measuring exact `.card` height + body padding rather than `scrollHeight` so the iframe both grows AND shrinks cleanly with zero trapped scrollbar) plus `img.onload`, zoom-toggle, and `window.resize` reporting in all 6 Cartridges.
   - Wired `KernelShell` to dynamically size `<iframe className={styles.sandboxFrame} style={{ height: `${frameHeight}px` }} />` (clamped safely to `320–2400 px`) and removed the fixed `height: 580px` cap (`4459802`).

## Code's checks (Fix round 2)

1. **Automated tests, typecheck & production build**
   - **Where:** Repo root (`phase-1-kernel` at `4459802`).
   - **Do:** Run `npm test`, `npm run typecheck`, and `npm run build`.
   - **See:** All 7 Vitest suites green (including `cartridge:resize` validation, `max-width: 1200px`, `max-height: 520px`, `ResizeObserver`, and zero `#ffe58f` / `.phrase.active` assertions), `0` TypeScript errors, `17/17` routes built cleanly.
   - **Pass:** `npm test` passed `7/7` files (`25/25` tests in `794 ms`); `npm run typecheck` passed (`0` errors); `npm run build` compiled in `377 ms` and generated `17/17` routes.

2. **Live browser layout, large artwork, dynamic iframe resize & calm unhighlighted playback**
   - **Where:** `http://localhost:3000/wall` at `1366×960` on rebuilt `npm run start` (`NODE_ENV=production`).
   - **Do:** Open `Wonder`, `World` (with `"Read it to me"` playing), `Look` (initial → zoomed in → zoomed back out), `Listen`, and `Boat`; inspect rendered iframe & `.visual-img` `boundingBox()`, `/api/speech/say` response, `.phrase.active` count during playback, and console errors.
   - **See:**
     - `Wonder`: iframe `1196×844 px`, JWST mirror `795×520 px` (no trapped inner scrollbar).
     - `World`: iframe `1196×832 px`, *Pont du Gard* `1112×455 px`; clicking *"Read it to me"* returned `/api/speech/say` HTTP `206` (`X-Speech-Cache: HIT`, `Content-Length: 194592`), button switched to `Stop`, `.phrase.active` count = `0` (completely calm printed page), cleanly stopped.
     - `Look`: initial iframe `1196×871 px` (*School of Athens* `796×520 px`) → zoomed in `1196×1077 px` (`1112×726 px`) → zoomed back out `1196×871 px` (`796×520 px`).
     - `Listen`: iframe `1196×901 px`, Bach BWV 1087 close-up `1060×520 px`.
     - `Boat`: iframe `1196×387 px` (compact height, zero wasted space or inner scrollbar).
     - Console errors: `0`. Local gitignored screenshots inspected (`docs/reports/2026-12-07-wall-showcase/world-calm-playback.png`, `look-large.png`, `listen-large.png`, `boat-compact.png`).
   - **Pass:** Confirmed live in Chromium (`0` console errors).

## Your look (Fix round 2)

Estimated time: **4 minutes** (rebuilt production server is running now at `http://localhost:3000/wall`).

1. **Calm unhighlighted reading (`World` / `Look` / `Wonder`):** Open `http://localhost:3000/wall`, click any Inquiry tile, and click *"Read it to me"* — does `Sulafat` read smoothly while the text stays completely still and calm with zero moving yellow highlight? **Pass □ Fail □ — if fail, what you saw**
2. **Wide screen & large immediate artwork (`Wonder`, `Look`, `World`, `Listen`):** Open `Wonder`, `Look`, `World`, and `Listen` on `http://localhost:3000/wall` — do the wide `1200px` layout and large default artwork feel striking immediately on open, and does clicking an image smoothly grow and shrink the card? **Pass □ Fail □ — if fail, what you saw**
3. **Zero trapped inner scrollbar (`Look`, `Listen`, `Boat`):** Check any Inquiry tile and `Boat` on `http://localhost:3000/wall` — does the card auto-size cleanly to fit its image, text, and question box (or compact `Boat` crate grid) with no cramped internal iframe scrollbar? **Pass □ Fail □ — if fail, what you saw**

At the last stop, type `/wwc:close` to close and hold, or `/wwc:release` to close and release — either, typed clean, is your go for the look; name a failure without it.
