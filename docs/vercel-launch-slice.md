# Brief: live Vercel deployment, canonical metadata, and domain redirects (`quarktutor.org`)

**Phase 1 work on `phase-1-kernel`.** Drafted 21 December 2026 in the chat. Board row: "Live Vercel deployment & domain redirects (`quarktutor.org`)", at *next*, under the project *The public website (quarktutor.org)* (the 3rd and final slice of that project). `docs/board.md` and this brief carry uncommitted chat updates on `phase-1-kernel`: on go Code commits them with the row moved to *building*.

**Status: ready.**

**Size:** an hour. Nothing visual on screen changes, and nothing touches any database or `../quark`.

## Before the job (completed by Brandon, 21 December 2026)

1. Imported `https://github.com/quark-tutor/quark-tutor` (`main`) into Vercel (`reisen-family/quark-tutor`, Hobby plan, zero secret env vars).
2. Configured `quarktutor.org` on `Production`, and configured all five alternate hostnames (`www.quarktutor.org`, `quark-tutor.org`, `www.quark-tutor.org`, `quark-ai.org`, `www.quark-ai.org`) as `301 Moved Permanently` redirects to `quarktutor.org`.
3. Updated GoDaddy DNS records (`A @ -> 216.198.79.1`, `CNAME www -> 1d42d2f74182a252.vercel-dns-017.com.`) across `quarktutor.org`, `quark-tutor.org`, and `quark-ai.org`; all six domain rows show active blue SSL checkmarks in Vercel.

## Why

The Vercel project and GoDaddy DNS records are now live on the internet, but the codebase itself does not yet declare `https://quarktutor.org` as its canonical origin (`metadataBase`, canonical URLs, `robots.txt`, `sitemap.xml`, and preventing `.vercel.app` preview URLs from competing with `quarktutor.org` in search indexes), nor do `docs/as-built.md`, `README.md`, and `docs/board.md` record the verified live deployment or test automatic GitHub `main` → Vercel continuous deployment end-to-end.

Finishing and releasing this slice completes all three slices of **The public website (`quarktutor.org`)** goal so the entire project moves to `live`.

## What is true when this is done

1. **Canonical `https://quarktutor.org` metadata is set across all public routes.**
   - `app/layout.tsx` sets `metadataBase: new URL("https://quarktutor.org")` and clean OpenGraph defaults (`siteName: "Quark Tutor"`, `type: "website"`).
   - Public pages (`/`, `/research`, `/research/[slug]`, `/beliefs`, `/wall`) declare clean relative `alternates.canonical` paths (`"/"`, `"/research"`, `"/research/<slug>"`, `"/beliefs"`, `"/wall"`) so search engines, grant reviewers, and shared links always point to `https://quarktutor.org`.
2. **`robots.txt`, `sitemap.xml`, and `.vercel.app` duplicate-index prevention are in place and tested.**
   - `app/robots.ts` serves `/robots.txt` allowing public crawling of `/` and pointing `sitemap` to `https://quarktutor.org/sitemap.xml` (disallowing `/api/`).
   - `app/sitemap.ts` serves `/sitemap.xml` dynamically including `/`, `/research`, every concept slug from `RESEARCH_CONCEPTS` (`/research/<slug>`), `/beliefs`, and `/wall` under `https://quarktutor.org`.
   - `next.config.ts` sets an `X-Robots-Tag: noindex` response header **only** when the incoming `host` header matches `*.vercel.app` (`has: [{ type: "header", key: "host", value: ".*\\.vercel\\.app" }]`), ensuring `quarktutor.org` is indexed normally while `quark-tutor.vercel.app` preview URLs never duplicate it in search results.
   - Covered by automated Vitest unit tests (`npm test`).
3. **Every live domain, HTTPS redirect, pre-baked asset, and production cost guard is verified over the internet.**
   - Verified directly via HTTPS requests (note: if local Windows DNS cache still holds an older entry on any hostname, verify against Google/Cloudflare public DNS `8.8.8.8` + `--resolve` or normal HTTPS once propagated, reporting exact HTTP status codes and `Location` headers):
     - `https://quarktutor.org/`, `/research`, `/beliefs`, and `/wall` return `200` over HTTPS (`Server: Vercel`).
     - `https://www.quarktutor.org`, `https://quark-tutor.org`, `https://www.quark-tutor.org`, `https://quark-ai.org`, and `https://www.quark-ai.org` all return `301` with `Location: https://quarktutor.org/`.
     - `https://quarktutor.org/api/speech/status` returns `200` with `cloudSpeechAllowed: false`.
     - Sample `/wall-media/*.webp` and pre-baked `/api/speech/say` requests on `https://quarktutor.org` return `200`/`206` (`X-Speech-Cache: HIT`) at \$0 runtime API cost, while an unbaked phrase returns `503` (`PUBLIC_CLOUD_SPEECH_PAUSED`).
   - During `/wwc:release` (after `git push origin phase-1-kernel:main`), verify Vercel's automatic deployment completes on `main` (via `gh api repos/quark-tutor/quark-tutor/commits/<sha>/statuses` / `deployments` or polling `https://quarktutor.org/sitemap.xml` and `https://quarktutor.org/robots.txt` until HTTP `200`) and record the result in the release report.
4. **Records and board close out the whole *The public website (quarktutor.org)* project.**
   - `docs/as-built.md` and `README.md` carry a live link to `https://quarktutor.org` in their top status note.
   - At `/wwc:release`, both `"Live Vercel deployment & domain redirects (quarktutor.org)"` and its parent project **`"The public website (quarktutor.org)"`** (`3 of 3 built`) move to `live` on `docs/board.md`, and `npm run docs:board` rebuilds `Quark Tutor board.html`.

## What Code will meet (read by the chat, 21 Dec; check each)

- `phase-1-kernel` is ahead of `main` (`b1d908f`) only by the 8 December release records commit; `docs/board.md` has `"Live Vercel deployment & domain redirects (quarktutor.org)"` at `next` (top and only row of `Next`).
- `app/layout.tsx` exports `metadata` without `metadataBase` or `alternates`; `app/research/[slug]/page.tsx` already exports `generateMetadata` where `alternates: { canonical: ... }` can be added cleanly alongside `app/page.tsx`, `app/research/page.tsx`, `app/beliefs/page.tsx`, and `app/wall/page.tsx`.
- `content/research/concepts.ts` exports `RESEARCH_CONCEPTS`, so `app/sitemap.ts` can derive every `/research/<slug>` URL from one source of truth with zero hardcoded duplication.
- Nothing on screen changes visually, so **no *First touch* and no *Your look* stop is needed** (`skills/job/SKILL.md`, step 2: *"A brief with nothing for Brandon says so, and needs no Your look"*).

## Stops

1. **After reading: live domain preflight & one-page plan.**
   - Run read-only checks on branch (`phase-1-kernel`), `git status`, and live HTTPS responses across `https://quarktutor.org` and the five `301` redirect domains.
   - Write Stop 1 to `docs/reports/2026-12-21-vercel-launch.md` first, then print it, ending *"reply go to take all of these"*.
   - On **go**, pull/rebase `origin/phase-1-kernel`, move this row to `building` in `docs/board.md`, and commit `docs/board.md`, `docs/vercel-launch-slice.md`, and `docs/reports/2026-12-21-vercel-launch.md` explicitly by name.
2. **The plate (no *Your look* needed: nothing visual on screen changed).**
   - Run `npm test`, `npm run typecheck`, `npm run build`, local `/robots.txt` + `/sitemap.xml` + canonical `<link rel="canonical">` checks, and live `https://quarktutor.org` HTTPS + `301` + pre-baked audio + cost-guard checks.
   - Write Stop 2 to `docs/reports/2026-12-21-vercel-launch.md`, commit it on `phase-1-kernel`, print it, and stop for Brandon's `/wwc:close` (or `close`) or `/wwc:release` (or `release`) — verifying post-push live `/sitemap.xml` and `/robots.txt` on `https://quarktutor.org` once `main` fast-forwards, moving both the slice and project *The public website (quarktutor.org)* to `live`, and running the independent 4-line `readback` subagent.

## Decided already (do not reopen)

- **`https://quarktutor.org` (bare apex, no `www.`) is the single canonical origin**; `www.quarktutor.org`, `quark-tutor.org`, `www.quark-tutor.org`, `quark-ai.org`, and `www.quark-ai.org` all `301`-redirect to `https://quarktutor.org/`.
- **Zero secret environment variables on Vercel** in this phase; all 42 `/wall` showcase clips play from static `public/wall-audio/` at \$0 runtime cost, and live paid cloud speech remains paused in production.
- **Hands off `../quark` and named-file `git add` only.**

## Not in this job

- Changing any visual styling or copy on `/`, `/research`, `/beliefs`, or `/wall`.
- Setting up Supabase or Cloudflare R2 (those belong to *Test/live Supabase & Cloudflare R2 storage plumbing*).
- Drafting the 501(c)(3) incorporation packet (unlocked as soon as this slice goes `live`).
