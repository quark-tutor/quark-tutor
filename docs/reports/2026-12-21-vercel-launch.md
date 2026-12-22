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
