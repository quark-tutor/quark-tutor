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
