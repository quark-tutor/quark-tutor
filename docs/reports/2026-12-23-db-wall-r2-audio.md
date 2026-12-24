# Report: database-backed Wonder Wall & Boat, and the R2 read-aloud cache

**Brief:** `docs/db-wall-r2-audio-slice.md`
**Date:** 23 December 2026, 21:54 to 22:35. Size: a slice (8 hours).
**Branch:** `phase-1-kernel`, the one checked out and the one the brief names
**Stop:** the plate, the brief's only stop
**Cost:** about $0.19 at list prices. $0.1712 is the seed's 32 new read-aloud clips, which are free inside Google's first million characters a month. The rest is under $0.02: model calls and one test clip in each smoke run.

---

**It works.** A paired screen now draws its wall from the database: ten approved units, tiles that rotate each day, no subject twice in a week, and whatever a guardian rules out gone at once. Read-aloud clips live in Cloudflare R2, so each is synthesized once and streamed after that. The public `/wall` is still the six showcase cards at $0. `npm run wall:smoke` proves it on the real test database and R2, 18 of 18 checks. It is on `phase-1-kernel` only; `main` is unchanged.

**One thing touches a rule, so you should know it before you release.** Rule 2 says nothing reaches a child without a guardian's "Looks good" tap. As the brief decided, a unit that touches none of the 24 value points goes onto a child's wall with no tap. A unit that does touch one never appears until its assignment has passed. No real child can see either yet, because no real device can be paired. The guardian screen in the next project is where that tap would go.

## Couldn't check

- **How the 32 new clips sound.** I can't listen. I checked that each is a whole MP3, plays in the browser, and carries the Hawaiian sound marks (3 words in the Hōkūleʻa passage). Whether the words sound right is for an ear; the ʻŌlelo Hawaiʻi ear-tuning is already its own job in `docs/bugs.md`.
- **A real iPad.** No pairing screen exists. The paired checks used desktop Chrome and a made-up device. The byte ranges iPad Safari asks for (206) were checked by request.
- **The Vercel preview's pages.** I read only the build: `success` on `d4aa93d`. Changes after that commit are to the two new scripts and this report.
- **Live.** No live database exists. `wall:seed:live` and `wall:smoke:live` are defined and were never run.

## What was done

The job ran straight through. The brief's row was the only one at *next*, with nothing else in hand. No stop was struck or added. The risky steps were paid text-to-speech and judge calls (cents), writes to the test database and test R2 only, and words a child will see, on the working branch only. No migration was needed.

1. **The catalog (`cartridges/wall-catalog.ts`).** 11 skills, the 6 Wonder Wall Cartridges, and 10 units: the five showcase cards and five new ones (Raphael's two hands, two hulls, a four-note tune, Hōkūleʻa's star steering, the tortoise and the hare). Every layer now carries a rubric for the judge. Boat takes its goods and prices from the family's settings.
2. **The daily wall (`kernel/planner/`, `GET /api/kernel/wall`).** It rotates the tiles, keeps one subject to a week, brings back a unit left unopened, and never repeats a finished one. After three active days without a tile, that tile opens with a shorter passage and leads with the child's favorite kind of card; no other tile is locked. A tile turned off, or blackballed by Cartridge, topic or value point, leaves the wall and will not open (403).
3. **Saving.** Each turn records its assignment, and a right answer or a hand-off to a person marks it done.
4. **Read-aloud (`kernel/speech/clip-cache.ts`, `/api/speech/say`).** It looks in the site's own clips, then this machine's cache, then R2. Only a paired device or a developer's machine can cause a new clip. Text that no approved unit or Boat trade holds gets 404.
5. **`npm run wall:seed` and `npm run wall:smoke`.** The seed is safe to repeat. The smoke takes 17 seconds and removes everything it makes.
6. **`npm run judge:smoke` updated.** Boots now need an approved Cartridge that the family has on, with a unit, so its temporary ones are made that way.

Commits: `eb7efe5` (board row, brief, decision), `9a14201` (catalog, wall, audio), `d4aa93d` (seed and smokes), then this report's commit.

### What the brief did not foresee, and what I decided

- **The brief's example rubric for Look did not fit Look's question.** The example is about Plato's and Aristotle's hands; that card asks about the painting's lines. Its rubric follows its real question, and the hands became their own card.
- **A Cartridge outside the six Wonder Wall ones is off until a family turns it on.**
- **A paired screen never falls back to the showcase cards.** If the database can't be reached, it says so calmly. Otherwise a card a guardian had ruled out could come back.
- **Cartridges are marked approved, but their `reviewed_at` date is empty.** I wrote the new cards and no person has reviewed them, so I did not record a review.
- **The spend ledger counts every character sent to Google**, pronunciation marks included, because Google bills for them.

## Checks

| Run | Result |
|---|---|
| `npm test` | 225 passed, in 19 files (163 before) |
| `npm run typecheck`, `npm run build` | clean |
| `npm run storage:smoke` | 23 of 23 |
| `npm run judge:smoke` | 37 of 37, $0.0060 |
| `npm run wall:seed`, first run | 11 skills, 6 Cartridges, 10 units; 65 clips: 33 copied from the site for nothing, 32 synthesized, 5,706 characters, $0.1712 |
| `npm run wall:seed`, second run | 0 added, 65 of 65 already in R2, 0 text-to-speech calls, $0 |
| `npm run wall:smoke` | 18 of 18 |

An early `wall:smoke` run failed two checks. Both were mistakes in the smoke, not the build: it compared text whose key order Postgres changes, and it used up both World units before the day it tested.

**In the browser**, against a local production server. Pictures are in `docs/reports/2026-12-23-db-wall-r2-audio/`, on this computer only.

1. **The public wall.** *Where:* `/wall`, no paired device. *Do:* open it. *See:* the six showcase cards, Boat on 3s and 4s. *Result:* pass (`01-unpaired-wall.png`).
2. **A public card.** *Where:* Wonder. *Do:* tap "Read it to me", then answer "so it could fold up and fit in the rocket". *See:* sound from the site's own clips, and "That's it!". *Result:* pass; 200 and 206 from `static`, and no new judge line in the ledger, so $0 (`02-unpaired-wonder.png`).
3. **A paired wall.** *Where:* `/wall` with a made-up device. *Do:* open it. *See:* World is Hōkūleʻa, Look is "Two Hands, Two Ideas", Boat is "5s & 6s". *Result:* pass (`03-paired-wall.png`).
4. **A database card with Hawaiian words.** *Where:* World. *Do:* tap "Read it to me", then answer "cuz the star always comes up at the same spot so he can point the boat by it". *See:* the star diagram, sound from R2, and "That's it!". *Result:* pass; 200 and 206 from `r2`, 3 Hawaiian words, judged live for $0.0002 (`04-world-hokulea-right.png`).
5. **Going deeper.** *Where:* the same card. *Do:* tap "Go deeper". *See:* the second layer, on ocean swells. *Result:* pass (`05-world-go-deeper.png`).
6. **Done is remembered.** *Where:* the wall. *Do:* go back and reload. *See:* World marked Done, the rest open. *Result:* pass (`06-paired-wall-done.png`).
7. **Boat on 5s and 6s.** *Where:* Boat. *Do:* answer "twenty four" to 4 crates at $6. *See:* "Right: 4 lots of $6 is $24!" and $58 in the boat. *Result:* pass (`07-boat-5s-6s.png`).
8. **Look from the database.** *Where:* Look. *Do:* open it. *See:* "Two Hands, Two Ideas" over Raphael's painting. *Result:* pass (`08-look-two-hands.png`).
9. **What was saved.** *Where:* the test database. *Do:* read the made-up family's rows, then remove them. *See:* three turns, each with its assignment; World and Boat done. *Result:* pass; 0 rows left.

## Found, not built

- **"Go deeper" during a read-aloud keeps reading the old card.** The child hears the first passage over the second until it ends or they tap Stop. It was so before this job.
- **Two units a tile run out fast.** When a child finishes both, that tile leaves the wall until more are written. Nothing breaks; more units are the authoring project's work.
- **`slots_per_day` above 1 still shows one tile.** Nothing breaks; no screen sets it yet.
- **The first load after pairing can show the preview cards for a moment** before the family's wall arrives. Nothing opens unchecked: every open is checked by the server.
- **The Hōkūleʻa card's second layer is about swells but shows the star diagram again.** Nothing breaks.
- **Google's sign-in library warns that an option we pass (`keyFilename`) is deprecated.** Nothing breaks today; a later version of the library may drop it.

## What is where

- **`phase-1-kernel`:** everything above. **`main` and `quarktutor.org`:** unchanged.
- **`quark-tutor-test`:** the catalog and its 65 clips stay, as the brief asked, with 32 ledger lines for the seed's spend. No smoke rows are left.
- **This computer:** the server I started is stopped, my browser tab is closed, and the made-up device's cookie is removed.
- **Quark v1:** not touched. No child is named in any file.
- **To see a paired screen yourself:** `npm run wall:smoke -- --pair-only --token=<32 or more made-up characters>`, put that token in a `quark_device` cookie on `http://127.0.0.1:<port>` (`localhost` does not accept it), then `npm run wall:smoke -- --cleanup-only`.

## At the close

This is the last of 4 slices. At the close or release, this slice and the project row *The Wonder Wall & Tutor Kernel* both move to `live`. The records (as-built, decisions, README, spec pages) are the close's work and are not written yet.

The brief has nothing for your eyes, so there is no *Your look*.

At the last stop, type `/wwc:close` to close and hold, or `/wwc:release` to close and release.
