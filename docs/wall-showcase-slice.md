# Brief: Wonder Wall preview showcase (real public-domain images and pre-baked reading voice)

**Phase 1 work on `phase-1-kernel`.** Drafted 7 December 2026 in the chat. Board row: "Wonder Wall preview showcase", at *next*, under the project *The public website (quarktutor.org)*. `docs/board.md`, `docs/decisions.md`, `docs/bugs.md`, and this brief carry uncommitted chat updates on `phase-1-kernel`: on go Code commits them with the row moved to *building*.

**Status: ready.**

**Size:** a slice. Upgrades `/wall`'s sample cards with real public-domain art and engineering photography (`public/wall-media/`), same-origin sandbox CSP image support, clean-English text, and pre-generated static `Sulafat` MP3 audio (`public/wall-audio/`) so visitors on `quarktutor.org/wall` hear the real reading voice at \$0 runtime cloud cost.

## Why

The public pages (`/`, `/research`, `/beliefs`) are ready, but `/wall` still shows the early engineering spike: no real photographs or paintings, and a `Wonder` volcano card full of ʻŌlelo Hawaiʻi terms (`pāhoehoe`, `Kīlauea`, `ʻaʻā`) that `en-US-Chirp3-HD-Sulafat` still mispronounces (now filed in `docs/bugs.md` as its own speech fix). Worse, once deployed to production on Vercel, the cloud-speech cost guard pauses live Google Cloud TTS—meaning visitors clicking *"Read it to me"* on `quarktutor.org/wall` would hear nothing unless the sample audio is pre-baked.

Brandon, 7 December 2026:
- "for the wonder wall, we should probably scrap the Wonder sheet and put a new one in. it's still not able to handle pahoehoe, kalauea, or a number of other words. also, a key part of the experience is the images that come with them, and there are no images right now... we really want this sample of the wonder wall to be a good representation of what it can accomplish."
- "Many of the greatest works of art, and many of humanities deepest expressions of technology are freely available online for everyone to see and learn from. and instead of that, my children are watching hour long videos of a truck rolling downhill hitting blocks. without a guide, without a tutor, the thing that grabs attention the firmest wins, and learning loses. if we show parents a cartridge showing fantastic technology, and priceless art, the difference is obvious and easy to see."

## What is true when this is done

1. **Every Inquiry tile on `/wall` displays a real, crisp public-domain work of art, engineering/nature photograph, manuscript, or classic book illustration from `public/wall-media/` — with zero third-party network leaks.**
   - Images are downloaded once during this job from verified public-domain / CC0 sources (Wikimedia Commons Public Domain / Met Museum Open Access / NASA Public Domain), resized/compressed sensibly for crisp retina display without repository bloat (e.g., WebP or JPEG ~80–220 KB each under `public/wall-media/`), and displayed with a quiet, single-line source & license caption beneath the image (matching `CLAUDE.md` convention: *"Every outside content item carries its source and license"*).
   - **Sandbox privacy preserved:** `<iframe sandbox="allow-scripts">` remains null-origin (`allow-same-origin` is **never** added). Instead, `KernelShell` injects Quark's own origin (`window.location.origin`) into the Cartridge CSP (`img-src ${origin} data:; connect-src 'none';`) and passes `mediaOrigin: window.location.origin` in `kernel:boot` (or resolves `/wall-media/...` against `mediaOrigin`) so images load strictly from Quark's own origin while **every external domain on the internet stays 100% blocked by browser CSP**.
2. **All six `/wall` sample tiles use clean, vivid English that `Sulafat` pronounces flawlessly:**
   - **`Look` (Priceless Art):** Raphael's *The School of Athens* (1509–1511, public domain) — how linear perspective aims every architectural line at a vanishing point right between Plato and Aristotle to focus your eye inside a room of fifty thinkers (Layer 1 + Layer 2 + optional related branch to Hokusai's *The Great Wave off Kanagawa*, Met Open Access CC0, framing distant Mount Fuji inside a towering wave).
   - **`Wonder` (Fantastic Technology — replaces the Hawaiian lava card):** NASA's *James Webb Space Telescope* 18-segment folding gold mirror (NASA public domain) — why engineers built a giant curved mirror out of eighteen hexagons that folded like origami inside a rocket fairing, and why a microscopic coat of pure gold reflects faint infrared starlight far better than ordinary silver mirrors (Layer 1 + Layer 2).
   - **`Listen` (Musical Craft):** J.S. Bach's handwritten puzzle-canon manuscript (public domain archival image) paired with the interactive WebAudio two-voice round player — seeing a real composer's score while hearing how one melody stacked a few beats apart weaves harmony without clashing (Layer 1 + Layer 2).
   - **`World` (History, Place & Engineering — clean English):** The 2,000-year-old Roman *Pont du Gard* aqueduct in southern France (public domain photograph) — how Roman engineers carried millions of gallons of spring water across a river valley using gravity alone (dropping just inches per mile) on three tiers of cut stone arches standing for two millennia with zero mortar (Layer 1 + Layer 2).
   - **`Story` (Classic Illustrated Literature):** Aesop's *The Crow and the Pitcher* paired with Milo Winter's 1919 public-domain watercolor illustration (*The Aesop for Children*, public domain) — keeping the two layers and vocabulary chips (`Pitcher`, `Brink`).
   - **`Boat` (Concrete Fluency Engine — clean English):** Harbor Market multiplication (`3s & 4s`) updated to clean-English trade goods (e.g., *Cedar Timber* at \$3 a crate and *Woven Rope* or *Copper Ingots* at \$4 a crate, replacing `Kalo`, `ʻUala`, `Hilo`, and `Kawaihae` in the public showcase so every word reads cleanly in `en-US` Sulafat while preserving the exact visual crate-counting mechanics).
3. **Static `Sulafat` Read-Along MP3s are pre-generated into `public/wall-audio/` so *"Read it to me"* works in production at \$0 runtime API cost.**
   - Add a repeatable script (`scripts/build-wall-audio.mts` / `npm run wall:audio`) that reads every speakable `card.read` and `card.hint.*` line from `WALL_CARTRIDGES` (plus Boat's initial trade prompt and optional common slider states, or reads Boat's static intro/question cleanly) and synthesizes any missing MP3s via `en-US-Chirp3-HD-Sulafat` (using local `.env.local` credentials during the build job, `< $0.05` total one-time TTS spend) into `public/wall-audio/<hash>.mp3`.
   - Update `readCachedPhraseMp3` in `kernel/speech/google-cloud.ts` to check `public/wall-audio/<hash>.mp3` first (before `.speech-cache/<hash>.mp3`). Because `/api/speech/say` already serves `readCachedPhraseMp3` hits **before** checking `checkLiveCloudSpeechGuard()`, every pre-baked sample card plays `Sulafat` with synchronized yellow phrase highlighting in `NODE_ENV === "production"` on Vercel with **zero Google credentials deployed and \$0 runtime API spend**.
   - Hide the `ʻŌlelo Hawaiʻi IPA` toggle pill from the default kid/preview voice bar on `/wall` (keep engineering toggles inside `?lab=1` only) so the voice bar stays even cleaner and distraction-free.
4. **Rule 7 minimalism and all automated checks stay green.**
   - Inside an open Cartridge on `/wall`, `<header>` still contains strictly the single `Back to wall` button.
   - Vitest tests verify: (a) every image referenced in `WALL_CARTRIDGES` exists in `public/wall-media/` and carries non-empty source + license attribution; (b) every `InquiryUnit` layer's primary `card.read` text (and clue lines) has a matching pre-baked `.mp3` file in `public/wall-audio/` that `/api/speech/say` serves with `200` (`X-Speech-Cache: HIT`) even under `NODE_ENV=production` with `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH` unset!

## What Code will meet (read by the chat, 7 Dec; check each)

- `cartridges/wall-cartridges.ts` currently holds `INQUIRY_UNITS`, `BOAT_SRCDOC`, and `STRICT_CSP` (`img-src data:`). Remember `<iframe srcDoc>` has an opaque `null` origin, so relative `<img src="/wall-media/...">` inside `srcDoc` needs `mediaOrigin` (e.g., `http://localhost:3000` or `https://quarktutor.org`) prepended and `img-src ${mediaOrigin} data:` injected by `KernelShell` into the `srcDoc` CSP meta tag (never `allow-same-origin` and never wildcard `img-src https:`).
- `kernel/bridge/protocol.ts` validates `KernelBootPayload` (`assertPrivacySafeBoot`); adding an optional `mediaOrigin?: string` field to `KernelBootPayload` is privacy-safe (it carries the host origin only, zero child PII).
- `kernel/speech/allowlist.ts` derives the speakable text allowlist automatically from `WALL_CARTRIDGES`—check how Boat's dynamic slider lines interact with `allowlist.ts` so every `Boat` slider position (`2..6` crates of each good, or its speakable lines) is both on the allowlist and pre-baked in `public/wall-audio/` (note: Boat only has `2` goods × `5` crate counts = `10` short lines if `money` isn't baked into the spoken string, e.g., *"Buy 4 crates of Cedar Timber at $3 each. Tell the trader what you owe."* — removing dynamic `You have $24` from the spoken prompt makes all ~9 slider states 100% static and pre-bakeable!).
- `.gitignore` currently ignores `docs/reports/**/*.png` (keep report screenshots gitignored!), while `public/wall-media/*` and `public/wall-audio/*.mp3` are intentional public showcase assets and should be committed explicitly by name.
- Local `.env.local` already holds `GOOGLE_APPLICATION_CREDENTIALS` for generating the static `public/wall-audio/*.mp3` files during this job (do not print or read secret values into logs or reports).

## Stops

1. **After reading: the one-page design.**
   - Check branch (`phase-1-kernel`), `git status`, and confirm local Google TTS credentials are detected via `hasGoogleCredentials()` (boolean check only, never printing `.env.local`).
   - Write Stop 1 to `docs/reports/2026-12-07-wall-showcase.md` first, then print it:
     - exact 6 sample tiles, public-domain image sources + licenses, and target file sizes;
     - how `KernelShell` + `protocol.ts` lock `img-src` strictly to `window.location.origin` + `data:` inside the null-origin sandbox;
     - exact count of static `Sulafat` MP3s to pre-bake into `public/wall-audio/` (including making Boat's spoken trade prompt independent of current wallet balance so every crate count is 100% pre-baked) and estimated one-time TTS cost (`< $0.05`, well under the \$25 line);
     - any open question with recommended answer, ending *"reply go to take all of these"*.
   - On **go**, pull/rebase `origin/phase-1-kernel`, move this row to `building` in `docs/board.md`, and commit `docs/board.md`, `docs/decisions.md`, `docs/bugs.md`, `docs/wall-showcase-slice.md`, and `docs/reports/2026-12-07-wall-showcase.md` explicitly by name.
2. **Your look (under 10 minutes) → the plate.** *(No separate First touch stop needed unless an image source fails: the `/wall` screen layout already exists, and *Your look* lets Brandon inspect every picture and hear every pre-baked voice card directly.)*
   - Code runs all objective checks first (`npm test`, `npm run typecheck`, `npm run build`, verifying all images render with `naturalWidth > 0` inside the sandboxed iframe, verifying CSP still blocks external network fetches, and verifying `/api/speech/say` returns `200` `X-Speech-Cache: HIT` for every tile under `NODE_ENV=production`).
   - Write Stop 2 (*Your look*) to `docs/reports/2026-12-07-wall-showcase.md` with four standalone checks for Brandon on `http://localhost:3000/wall`:
     1. **Priceless art & photography (`Look`, `Wonder`, `World`, `Story`, `Listen`):** Click into each tile—do the images load crisply inside the card with clean attribution, and do they feel worthy of showing a parent what Quark is built for? `Pass □ Fail □`
     2. **Real reading voice (`Read it to me`):** Click *"Read it to me"* on `Wonder` (James Webb mirror), `Look` (*School of Athens*), and `World` (*Pont du Gard*)—does `Sulafat` read every word smoothly and naturally with yellow phrase highlighting and zero butchered words? `Pass □ Fail □`
     3. **Harbor Market (`Boat`):** Open `Boat`, move the crate slider, and click *"Read it to me"*—does the clean-English trade prompt read cleanly and do the visual crate mechanics still work? `Pass □ Fail □`
     4. **Distraction-free kid screen:** While any Cartridge is open, is the top bar still strictly `Back to wall` and is the voice bar clean (with the Hawaiian IPA engineering checkbox moved out of the default kid view into `?lab=1`)? `Pass □ Fail □`
   - Wait for Brandon's `/wwc:close` (or `close`) or `/wwc:release` (or `release`), ending with the independent 4-line `readback` subagent.

## Decided already (do not reopen)

- **Scrap the Hawaiian lava `Wonder` card from the public `/wall` sample** and clear Hawaiian words out of the public `/wall` showcase; Hawaiian TTS tuning is tracked separately in `docs/bugs.md`.
- **Real public-domain images served strictly from Quark's own origin** (`public/wall-media/`), never third-party URLs, and never relaxing `sandbox="allow-scripts"` with `allow-same-origin`.
- **Pre-bake static `Sulafat` MP3s into `public/wall-audio/`** so production visitors hear the real voice at \$0 runtime cost.
- **Keep report verification PNGs gitignored** (`docs/reports/**/*.png`); only commit the curated `public/wall-media/*` images and `public/wall-audio/*.mp3` clips by explicit file name.
- **Hands off `../quark`.**

## Not in this job

- Fixing Chirp 3 HD ʻŌlelo Hawaiʻi IPA pronunciation (`docs/bugs.md`).
- Connecting Vercel or changing GoDaddy DNS records (the very next slice once `/wall` shines).
- Wiring Supabase or Cloudflare R2.
