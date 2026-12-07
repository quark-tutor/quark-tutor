# Decisions

Every product, architecture, and workflow decision `quark-tutor` rests on, newest first, with the date it was made.

---

## 6 December 2026: Released to `main` (`9c191f6`)

- **Released to `main`, 6 December 2026:** Clean baseline & GitHub repository setup (`docs/baseline-slice.md`, 3 commits fast-forwarded `8005c87..9c191f6` on `https://github.com/quark-tutor/quark-tutor`). Brandon typed `"go"` at Stop 1, `"/wwc:release"` at Stop 2, and `"go"` at the release stop.

---

## 6 December 2026: Public repository from day one (`github.com/quark-tutor/quark-tutor`)

- **Open for audit from the first commit:** `quark-tutor` is published publicly at `https://github.com/quark-tutor/quark-tutor` from day one under MIT + CC BY 4.0, with zero secrets and zero child names anywhere in the repository (Brandon, 6 Dec 2026: *"yes, our repo should be public from day 1. reverse engineering software is comically easy these days anyway and that way anyone can audit it whenever they like which makes everyone trust it more."*).
- **Baseline root commit executed (6 Dec 2026):** Brandon replied `"go"` at Stop 1 of `docs/baseline-slice.md`, authorizing creation of public `quark-tutor/quark-tutor`, committing the 43 audited baseline files on `main` (`8005c87`, including Next.js-generated `AGENTS.md` to keep the tree clean and keeping WWC docs as drafted), deleting unused spike scratch files (`cartridges/demo-cartridges.ts`, `scripts/speech-smoke.mts`), and opening working branch `phase-1-kernel`.

---

## 6 December 2026: WWC workflow split and clean migration board

- **Strict chat vs. Code split ("One voice"):** Planning, architecture, reading job reports, curating `docs/board.md`, and writing self-contained `-slice.md` briefs happen in the planning chat. Each slice is built cold in a separate session (currently a fresh Antigravity session reading `../working-with-claude` + `CLAUDE.md` + the brief while Claude is degraded).
- **Separate clean board in `quark-tutor`:** `quark-tutor` keeps its own `docs/board.md` (`Quark Tutor board.html` via `npm run docs:board`), leaving `../quark` untouched on live until a full migration path and shadow week are proven.
- **Provider-agnostic model layer:** Because single-vendor outages happen, the answer judge, policy gate, and lesson authoring in `quark-tutor` will sit behind a multi-provider adapter (Gemini, Claude, OpenAI/open-weight) rather than locking to one vendor.

---

## 6 December 2026: Minimalist kid screen while a Cartridge is loaded

- **Minimum cognitive distraction:** While a child has a Cartridge open, the screen shows no sibling tile tabs or extra navigation headers—only a single `Back to wall` button above the Cartridge and the voice/answer bar below it (Brandon, 6 Dec 2026: *"keep the absolute minimum of text on the screen while a cartridge is loaded that is not relavent to the cartridge itself. in my mind the least you can have is one button saying 'back to wall'"*).
- **Engineering inspector hidden by default:** Voice bake-off and database inspector panels appear only when `?lab=1` is in the URL.

---

## 6 December 2026: Wonder Wall Cartridges, variable depth, and avoidance rule

- **Single-word Inquiry Cartridge names:** Keep single-word definitional power on the Wonder Wall: **`Look · Wonder · Listen · World · Story`** plus **`Boat`** (replacing `Then` with `World` to cover both geography and history, replacing `Read` with `Story`, and retiring LLM `Puzzle` in favor of concrete `Boat` / math Cartridges). Keep `"Wonder"` on the Wonder Wall.
- **Interest-led variable depth:** Do not hard-code every Cartridge to 4 rigid layers; allow Cartridges and units to support variable depth (e.g., 2 to 6 layers plus related-topic branching) driven by genuine curiosity and real feedback over time.
- **Avoidance handled by lowering the doorstep, never mandating:** When a child repeatedly skips a Cartridge (`>= 3` days), never lock the rest of the wall or force it; instead, make the avoided tile more approachable (`lowerDoorstep: true`, shorter entry layer, framed through a subject/Lens the child already enjoys).

---

## 5–6 December 2026: Kernel + Sandboxed Cartridges + Open Commons (`quarktutor.org`)

- **Domains:** `quarktutor.org` is primary; `quark-tutor.org` and `quark-ai.org` 301-redirect at the host level. Never add `"AI"` to any user-facing name.
- **Zero profit & zero ToS gray areas:** MIT code + CC BY 4.0 shared curriculum. Never build headless consumer-subscription workers or credential proxies; contributors donate via human-driven open-source PRs / browser paste-studio (`quarktutor.org/contribute`), local open-weight models, or official API grants.
- **Fixed 6-point database contract & privacy firewall:** The Postgres schema (`0001_kernel_foundation.sql`) stays fixed across unlimited Cartridges (`cartridges`, `curriculum_units`, `family_unit_approvals`, `cartridge_states`, partitioned `learning_events`, `skill_mastery`). Cartridges run inside `<iframe sandbox="allow-scripts">` with `connect-src 'none'` and zero child PII.
- **Voice & ears at scale:** Keep Google Cloud Chirp 3 HD (`Sulafat`) as the single tutor voice, strip commas inside numbers before synthesis, apply ʻŌlelo Hawaiʻi IPA `<phoneme>` SSML tags, and cache every Commons line once in Cloudflare R2 (\$0 egress, zero child nicknames in audio). Pair with On-Device WebGPU STT (`Moonshine Base` / `Whisper Base`) and ultra-low-cost Whisper cloud fallback with zero answer-key biasing.
