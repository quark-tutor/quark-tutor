# Report: live Vercel deployment, canonical metadata, and domain redirects (`quarktutor.org`)

**Brief:** `docs/vercel-launch-slice.md`
**Date:** 21 December 2026
**Branch:** `phase-1-kernel`
**Closed at:** 21:09, on `/wwc:release` (its step 0)
**Cost:** cost: not read. No paid API was called.

---

## Couldn't check

- **The new files on the real domain, before the release.** At this close `https://quarktutor.org/robots.txt` and `/sitemap.xml` still answer `404`, and `quark-tutor.vercel.app` still sends no `noindex`, because `main` has not moved. The release takes these checks and puts them in its own report.
- **The pages inside Vercel's preview.** The preview address redirects to Vercel's sign-in, so only its build result was read (`success`).
- **Pictures.** None were taken: every check here reads a header, a file or the page source. "Nothing on screen changed" rests on the page text being identical to the live site on all 12 pages, and on the code change touching no layout, style or copy.

## What was done

1. **Stop 1 (read only):** checked the live site, the five redirect domains, the branch, the board and the deny list, and wrote the plan. Brandon typed *"go — also set the GitHub repository homepage link to https://quarktutor.org and commit .claude/settings.json by name."*
2. **Canonical address** (`app/site-url.ts`, `app/layout.tsx`, the five public pages): `https://quarktutor.org` is written once and used everywhere. Each page names its own canonical path; the layout carries only the OpenGraph defaults, so a page can never inherit another page's address.
3. **`app/robots.ts` and `app/sitemap.ts`:** crawling allowed except `/api/`, and 12 pages in the sitemap, with the 8 research pages read from `RESEARCH_CONCEPTS`.
4. **`next.config.ts`:** `X-Robots-Tag: noindex` only when the host is a `*.vercel.app` address. This uses Next's documented `host` match in place of the brief's `header` match on `host`; it covers the same addresses and also ignores a port or capital letters. Said at stop 1.
5. **`app/site-metadata.test.ts`:** 6 tests covering all of the above.
6. **Brandon's two additions:** the GitHub homepage link reads `https://quarktutor.org` (read back from GitHub; it had pointed at `quark-tutor.vercel.app`), and `.claude/settings.json` is committed.
7. **Records:** `docs/as-built.md` and `README.md` carry the live link in their top status note, `docs/decisions.md` has the day's decisions, and the board page is rebuilt.

## Checks

| Where | Do | See | Result |
|---|---|---|---|
| Repository | `npm test` | 8 files, 31 tests green | Pass |
| Repository | `npm run typecheck` | No errors | Pass |
| Repository | `npm run build` | Clean; `/robots.txt` and `/sitemap.xml` in the route list as static | Pass |
| Built site, local | Read `/robots.txt` | `Allow: /`, `Disallow: /api/`, sitemap at `https://quarktutor.org/sitemap.xml` | Pass |
| Built site, local | Read `/sitemap.xml` | 12 pages, all on `https://quarktutor.org` | Pass |
| Built site, local | Open all 12 sitemap pages | `200`, exactly one canonical link matching the page's own address, `og:site_name` "Quark Tutor" | Pass |
| Built site, local | Compare the text of those 12 pages with the live site | Identical | Pass |
| Built site, local | Ask for 6 addresses as two `*.vercel.app` hosts | `noindex` on every one | Pass |
| Built site, local | Ask for the same 6 as `quarktutor.org`, `www.quarktutor.org` and `localhost` | No `X-Robots-Tag` | Pass |
| Live, `quarktutor.org` | Open `/`, `/research`, `/beliefs`, `/wall` | `200`, `Server: Vercel` | Pass |
| Live, five other domains | Open `/` | `301`, `Location: https://quarktutor.org/` | Pass |
| Live | Read `/api/speech/status` | `200`, `cloudSpeechAllowed: false` | Pass |
| Live | Open all 6 `/wall-media/*.webp` | `200`, `image/webp` | Pass |
| Live | Ask for all 42 baked clips | `200`, `X-Speech-Cache: HIT`, byte-identical to `public/wall-audio/` | Pass |
| Live | Ask for part of a clip | `206`, `X-Speech-Cache: HIT` | Pass |
| Live | Ask for an unbaked phrase, and call `/api/speech/hear` | `503`, `PUBLIC_CLOUD_SPEECH_PAUSED` | Pass |
| GitHub | Read the `Vercel` status on `1e4f7a0` | `success`, "Deployment has completed" | Pass |

Nothing was for Brandon's eyes, so the brief had no *Your look*. Brandon's word at stop 2 was `/wwc:release`, typed clean at 21:09.

## Found, not built

- On Vercel, a full clip from `/api/speech/say` arrives without a `Content-Length` header. The 8 December job saw the same from `next start`. Nothing breaks: clips arrive whole, and the byte-range requests that browsers' audio players send answer `206` with the full size.

## Not done

- Nothing in the brief is dropped. Its release steps (the post-push checks on the live site, and moving the slice and its project to *live*) belong to the release and are in its report.

## What is on live

- `https://quarktutor.org` is public and serves `main` at `b1d908f`: `/`, `/research`, `/beliefs` and `/wall`, with paid cloud speech paused. The five other domains redirect to it.
- The canonical address, `robots.txt`, sitemap and `vercel.app` guard are on `phase-1-kernel` only.
- No database, no R2 bucket and nothing in `../quark` was touched. No child is named anywhere in this job's files.

## What you now do differently

- **A release now reaches the public at once.** Your "go" at a release stop updates `quarktutor.org` for every visitor as soon as Vercel finishes building (the preview build took about 20 seconds). Before today it only updated the code on GitHub.
