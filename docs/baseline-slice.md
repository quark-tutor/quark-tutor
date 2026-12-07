# Brief: clean baseline and public GitHub repository setup

**Phase 1 work on `phase-1-kernel`.** Drafted 6 December 2026 in the chat. Board row: "Clean baseline & GitHub repository setup", at *next*, under the project *The Wonder Wall & Tutor Kernel*. This brief and the board are in `C:\Users\BrandonReisen\Documents\quark-tutor` uncommitted (`0` commits exist yet).

**Status: ready.**

**Size:** a job. Nothing in it changes what a child or parent sees on screen, and nothing touches `../quark` or any database.

## Why

The initial Kernel, voice pipeline, Wonder Wall Cartridges, architecture specs (`docs/01`–`05`), and WWC records (`CLAUDE.md`, `docs/board.md`, `docs/as-built.md`, `docs/decisions.md`, `docs/bugs.md`) are sitting uncommitted in `C:\Users\BrandonReisen\Documents\quark-tutor`, alongside two early scratch files (`cartridges/demo-cartridges.ts` and `scripts/speech-smoke.mts`) that the app no longer uses. Before any database or feature slice runs under WWC, the repository needs a verified, secret-free initial commit on `main`, a public GitHub home under `github.com/quark-tutor`, and its working branch `phase-1-kernel`.

Brandon, 6 December 2026:
- "yes, our repo should be public from day 1. reverse engineering software is comically easy these days anyway and that way anyone can audit it whenever they like which makes everyone trust it more."

## What is true when this is done

1. **Unused early spike scratch files are removed.** `cartridges/demo-cartridges.ts` and `scripts/speech-smoke.mts` are deleted (by absolute path), and no file in the repository imports or references them.
2. **Every automated gate passes cleanly.** `npm test`, `npm run typecheck`, and `npm run build` all pass with zero errors.
3. **Zero secrets, local caches, or child names exist in tracked files.** Before committing, every file to be added is checked to ensure `.env.local`, `.speech-cache/`, `certificates/`, `Quark Tutor board.html`, and any real child's name are excluded. Every `git add` names its files explicitly (never `git add .` or `git add -A`).
4. **Public repository `github.com/quark-tutor/quark-tutor` exists and holds `main` and `phase-1-kernel`.** `main` holds the clean initial baseline; `phase-1-kernel` branches from `main` as the working branch (`CLAUDE.md` `## Method`).
5. **The records and board reflect the live baseline.** At close/release, `docs/as-built.md` and `README.md` carry a matching status line naming the commit and repository URL, `Clean baseline & GitHub repository setup` moves to `live` on `docs/board.md`, the next slice of *The Wonder Wall & Tutor Kernel* (`Test/live Supabase & Cloudflare R2 storage plumbing`) moves up to `next`, and `npm run docs:board` rebuilds `Quark Tutor board.html`.

## What Code will meet (read by the chat, 6 Dec; check each)

- `git status` shows an initialized repository on `main` with `0` commits and no `origin` remote yet.
- `../quark` uses `https://github.com/quark-tutor/quark.git`, so the GitHub organization `quark-tutor` already exists. Check `gh auth status` and whether `quark-tutor/quark-tutor` already exists on GitHub during step 1 before stopping.
- `.env.local`, `.speech-cache/`, `certificates/`, and `Quark Tutor board.html` exist locally on disk and are covered by `.gitignore`; verify `git status --ignored` confirms none of them can be staged.
- `cartridges/demo-cartridges.ts` and `scripts/speech-smoke.mts` are unused leftovers from before `cartridges/wall-cartridges.ts` replaced them; check by grep that nothing imports either before deleting them on go.
- `README.md` does not yet have a top *Status* line matching `CLAUDE.md`'s *Also at close* rule; add a concise one-line *Status* note at close.

## Stops

1. **After reading (guards creating the public GitHub repository `quark-tutor/quark-tutor` and pushing `main`).**
   - Step 1 (read-only): check `git branch --show-current`, `git status --short --ignored`, `gh auth status`, whether `gh repo view quark-tutor/quark-tutor` exists, and grep for any reference to `demo-cartridges` or `speech-smoke`.
   - Write Stop 1 to `docs/reports/2026-12-06-baseline.md` first, then print it:
     - exact list of files that will be committed in the root commit on `main`, confirming zero `.env*`, caches, certificates, or child names;
     - the two scratch files to be deleted by absolute path;
     - the three guard lines for creating the public repository `https://github.com/quark-tutor/quark-tutor` (`gh repo create quark-tutor/quark-tutor --public --source . --remote origin`) and pushing `main` + creating/pushing `phase-1-kernel`: what the commands do, what is publicly visible once pushed, and how it is undone (repository visibility/deletion on GitHub requires Brandon's hands).
     - End with *"reply go to take all of these"*.
   - On **go**:
     1. Delete `C:\Users\BrandonReisen\Documents\quark-tutor\cartridges\demo-cartridges.ts` and `C:\Users\BrandonReisen\Documents\quark-tutor\scripts\speech-smoke.mts`.
     2. Run `npm test`, `npm run typecheck`, and `npm run build`.
     3. Stage the baseline files explicitly by name onto `main`, audit `git diff --cached --stat`, and create the root commit on `main`.
     4. Create `https://github.com/quark-tutor/quark-tutor` (`--public`) with remote `origin`, and push `origin main`.
     5. Create `phase-1-kernel` (`git switch -c phase-1-kernel`), move this brief's row in `docs/board.md` to `building`, commit `docs/board.md` and `docs/reports/2026-12-06-baseline.md` by name, and push `-u origin phase-1-kernel`.
2. **The plate (no *Your look* needed: nothing on screen changed).**
   - Write the completed job state to `docs/reports/2026-12-06-baseline.md` (with `npm test`, `npm run typecheck`, `npm run build`, secret/PII audit, and GitHub branch verification results), commit it on `phase-1-kernel`, print it, and stop for Brandon's `close` or `release` word (followed by `release`'s fast-forward guard and the independent 4-line `readback` subagent).

## Decided already (do not reopen)

- **Public from day one** at `https://github.com/quark-tutor/quark-tutor` under MIT (code) and CC BY 4.0 (docs & curriculum).
- **Hands off `../quark`:** never read secrets from, modify, or touch `C:\Users\BrandonReisen\Documents\quark` or its databases.
- **Named-file staging only:** never run `git add .`, `git add -A`, or `git commit -a`.
- **One voice:** any adjacent finding goes under *Found, not built* in `docs/reports/2026-12-06-baseline.md`, never into `docs/board.md` or `docs/bugs.md`.

## Not in this job

- Creating or connecting any Supabase project or Cloudflare R2 bucket (that is the next slice, *Test/live Supabase & Cloudflare R2 storage plumbing*).
- Deploying to Vercel or pointing `quarktutor.org` DNS.
- Changing any UI component, Cartridge behavior, or speech route.
