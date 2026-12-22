# Job report: live Vercel deployment, canonical metadata, and domain redirects

**Brief:** `docs/vercel-launch-slice.md` · **Branch:** `phase-1-kernel` · **Size:** an hour · **Started:** 21 December 2026, 16:58

---

## Stop 1: after reading (21 December 2026)

**Where the job stands.** The site is live and answers correctly on all six domains. The code does not yet name `https://quarktutor.org` as its own address. Nothing has been changed; this file is the only thing written.

### Live checks (read only, over HTTPS with normal DNS)

| Check | Result |
|---|---|
| `/`, `/research`, `/beliefs`, `/wall` on `https://quarktutor.org` | Pass: `200`, `Server: Vercel` |
| All 8 `/research/<slug>` pages | Pass: `200` |
| `www.quarktutor.org`, `quark-tutor.org`, `www.quark-tutor.org`, `quark-ai.org`, `www.quark-ai.org` | Pass: `301`, `Location: https://quarktutor.org/`, valid certificates; `/research` is kept in the redirect |
| `/api/speech/status` | Pass: `200`, `cloudSpeechAllowed: false` |
| All 6 `/wall-media/*.webp` | Pass: `200`, `image/webp` |
| All 42 pre-baked clips through `/api/speech/say` | Pass: `200`, `X-Speech-Cache: HIT`; a byte-range request gives `206` |
| An approved phrase with no baked clip | Pass: `503`, `PUBLIC_CLOUD_SPEECH_PAUSED` |
| `/api/speech/hear` | Pass: `503`, `PUBLIC_CLOUD_SPEECH_PAUSED` |
| `/robots.txt`, `/sitemap.xml` | `404`: this job adds them |
| Canonical and OpenGraph tags on `/` | None: this job adds them |
| `https://quark-tutor.vercel.app` | `200` with no `X-Robots-Tag`: a full duplicate of the site that search engines may index; this job closes it |

### Branch and board

- On `phase-1-kernel`, the branch the brief names. It matches `origin/phase-1-kernel` at `f05a80e`, one records commit ahead of `main` (`b1d908f`).
- Uncommitted: `docs/board.md` and the brief (both expected), and `.claude/settings.json` (see *Found, not built*).
- The brief's row is the top and only row of Next. Nothing else is in hand.
- Vercel's build of `main` at `b1d908f` is recorded on GitHub as `success`.

### The plan, on go

1. Pull, move the row to *building*, and commit the board, the brief and this file by name.
2. Add the canonical address and OpenGraph defaults to `app/layout.tsx`, and a canonical path to each of the five public pages.
3. Add `app/robots.ts` and `app/sitemap.ts` (12 addresses, the 8 research pages read from `RESEARCH_CONCEPTS`), and the `noindex` header for `*.vercel.app` in `next.config.ts`, all with tests.
4. Run tests, typecheck and build, check the built site locally, and repeat the live checks.
5. Push `phase-1-kernel`, so Vercel builds this code as a preview before any release, and report that build's result at stop 2.

### Decided, not asked

- **Host rule:** the brief writes it as a `header` match on `host`. I will use Next's documented `host` match (`node_modules/next/dist/docs/app/api-reference/config/next-config-js/headers.md:275`). It covers the same addresses and also ignores a port or capital letters.
- **Watching the release:** GitHub's `deployments` list is empty for this repository, so the release check reads the commit's `Vercel` status instead.
- **One check has to wait for the release:** that `quark-tutor.vercel.app` sends `noindex` and `quarktutor.org` does not can be proven locally now, but on the live addresses only after `main` moves. It joins the release checks for `/robots.txt` and `/sitemap.xml`.
- **Release is now public at once:** a push to `main` updates `quarktutor.org` automatically. `/wwc:release` already stops for Brandon's go before that push, so no stop is added.
- **No *Your look*:** nothing on screen changes, as the brief says.
- No database, no paid API call, no `../quark`, and no step that needs Brandon's hands or meets the deny list.

### Found, not built

- The GitHub repository's public website link is `https://quark-tutor.vercel.app`, not `https://quarktutor.org`. Nothing breaks, but anyone who clicks it from GitHub lands on the duplicate address.
- `.claude/settings.json` (it only turns on the `wwc` plugin) is untracked here, while the sibling projects commit theirs. Nothing breaks on this computer; a fresh clone would lack the plugin setting.

**Reply go to take all of these.**

**Go, 21 December 2026, 17:03.** Brandon typed "go" and added two things to the job: set the GitHub repository's homepage link to `https://quarktutor.org`, and commit `.claude/settings.json` by name. Both move out of *Found, not built* and into the job.

---

## Stop 2: the plate (21 December 2026, 17:06)

**Where the job stands.** Everything in the brief that can be done before a release is done, tested and pushed to `phase-1-kernel` at `1e4f7a0`. Vercel built that commit successfully. `quarktutor.org` still runs the old code until `main` moves.

### Couldn't check

- **The new pages on the real domain.** `https://quarktutor.org/robots.txt` and `/sitemap.xml` still answer `404`, and `quark-tutor.vercel.app` still sends no `noindex`, because `main` has not moved. These are the release checks below.
- **The pages inside Vercel's preview.** The preview address redirects to Vercel's sign-in, so only its build result was read (`success`).
- **Pictures.** None were taken: every check here reads a header, a file or the page source. "Nothing on screen changed" rests on the page text being identical to the live site on all 12 pages, and on the code change touching no layout, style or copy.

### What was done

1. **Canonical address** (`app/site-url.ts`, `app/layout.tsx`, the five public pages): `https://quarktutor.org` is written once and used everywhere. Each page names its own canonical path; the layout carries only the OpenGraph defaults, so a page can never inherit another page's address.
2. **`app/robots.ts` and `app/sitemap.ts`:** crawling allowed except `/api/`, and 12 addresses in the sitemap, with the 8 research pages read from `RESEARCH_CONCEPTS`.
3. **`next.config.ts`:** `X-Robots-Tag: noindex` only when the host is a `*.vercel.app` address.
4. **`app/site-metadata.test.ts`:** 6 tests covering all of the above.
5. **Brandon's two additions:** the GitHub repository's homepage link now reads `https://quarktutor.org` (read back from GitHub), and `.claude/settings.json` is committed (`d888061`).

### Checks

| Where | Do | See | Result |
|---|---|---|---|
| Repository | `npm test` | 8 files, 31 tests green | Pass |
| Repository | `npm run typecheck` | No errors | Pass |
| Repository | `npm run build` | Clean; `/robots.txt` and `/sitemap.xml` in the route list as static | Pass |
| Built site, local | Read `/robots.txt` | `Allow: /`, `Disallow: /api/`, sitemap at `https://quarktutor.org/sitemap.xml` | Pass |
| Built site, local | Read `/sitemap.xml` | 12 addresses, all on `https://quarktutor.org` | Pass |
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

### Left for the release

- After `main` moves, read the commit's `Vercel` status until it finishes, then check on the live site: `/robots.txt` and `/sitemap.xml` answer `200`, the canonical links are there, `quark-tutor.vercel.app` sends `noindex`, and `quarktutor.org` does not.
- Move this slice and its project, *The public website (quarktutor.org)*, to *live*, and rebuild the board page.

The as-built page, the decisions log and the README status line are updated at the close.

### Found, not built

- On Vercel, a full clip from `/api/speech/say` arrives without a `Content-Length` header, which `docs/as-built.md` says it has. Nothing breaks: clips arrive whole, and byte-range requests, which iPad Safari uses, answer `206` with the full size.

**At the last stop, type `/wwc:close` to close and hold, or `/wwc:release` to close and release.** Nothing here is for your eyes, so there is no *Your look*.
