# Decisions

Every product, architecture, and workflow decision `quark-tutor` rests on, newest first, with the date it was made.

---

## 23 December 2026: Released to `main` (`403e7e8`)

- **Released to `main`, 23 December 2026:** database-backed Wonder Wall & Boat and the R2 read-aloud cache (`docs/db-wall-r2-audio-slice.md`, plus the prior release's records commits `8b54abd` and `82b97b0`, 8 commits fast-forwarded `b54e72d..403e7e8`). Brandon typed `/wwc:job docs/db-wall-r2-audio-slice.md` to start the job, `/wwc:release` cleanly at the plate (22:42), and `"go"` at the release stop (22:51). The push changed no migration, so it started no migrations run. This is the last slice of *The Wonder Wall & Tutor Kernel*, so the project is live. On `https://quarktutor.org` the database wall is asleep: Vercel holds no database or R2 key, and no device is paired.

---

## 23 December 2026: Neutral units need no tap yet, new Cartridges start off, and the database wall job's other builder's calls

Builder's calls, made in the database wall and R2 audio job on 23 December 2026 and said at its plate (`docs/reports/2026-12-23-db-wall-r2-audio.md`). Brandon typed `/wwc:job docs/db-wall-r2-audio-slice.md` to start the job and `/wwc:release` at the plate at 22:42, clean, with no failure named.

- **A unit that touches no value point goes onto a child's wall with no guardian tap (the brief's decision, repeated here because it touches rule 2):** rule 2 says nothing reaches a child without a guardian's "Looks good". No real device can be paired, so no real child meets this yet; the guardian screen of *Quick parent setup, belief quiz & screen linking* is where the tap goes. A unit that touches a value point never appears without an assignment that has already passed.
- **A Cartridge outside the six Wonder Wall ones is off until a family turns it on.** The brief set the default only for the six.
- **The wall and the boot ask the same questions,** so a tile that is not on the wall cannot be opened by its id either.
- **A blackballed topic matches whole words, without accents, and errs toward stopping more:** "rome" stops `ancient-rome`; "war" does not stop "warm".
- **A paired screen never falls back to the showcase cards.** If the server cannot be reached it says so calmly. Otherwise a card a guardian had ruled out could come back.
- **An assignment is done on a right answer or a hand-off to a person,** not on opening the card.
- **`reviewed_at` stays empty on the seeded Cartridges.** The brief has them approved, but the builder cannot record a person's review.
- **Look's Layer 1 rubric follows that layer's own question, the painting's lines (replaces the brief's example):** the example was about Plato's and Aristotle's hands, which became a card of their own, `look-athens-two-hands`.
- **The spend ledger counts every character sent to Google, SSML tags included,** because Google bills for them.
- **Google's credentials may still be read from the env file on demand** (`kernel/speech/google-cloud.ts`): `npm run wall:audio` relies on it. Nothing is read at import.
- **`npm run judge:smoke` registers its temporary Cartridges as approved, in the family's lineup and with a unit,** because a boot now requires all three.

---

## 23 December 2026: Database-backed Wonder Wall & Boat + Cloudflare R2 `Sulafat` audio cache

- **Briefing the 4th and final slice of *The Wonder Wall & Tutor Kernel* (`docs/db-wall-r2-audio-slice.md`):**
  - Seed and register the 6 canonical Wonder Wall Cartridges (`look`, `wonder`, `listen`, `world`, `story` as `kind = 'exploration'`; `boat` as `kind = 'practice'`) and multi-domain `skills` + approved `curriculum_units` (at least 2 units per Inquiry Cartridge with explicit `rubric` fields for the live LLM judge alongside clean `accepted` answers) idempotently on `quark-tutor-test` via `npm run wall:seed`.
  - Serve paired screens dynamically from `curriculum_units` + `assignments` (respecting `cartridges.status = 'approved'`, `family_cartridges`, active `blackballs`, real daily date rotation, multi-tag `subject_tags` cross-tile deduplication, unseen-unit recycling, and *"lower the doorstep"* avoidance handling), while keeping the static 6-card showcase as the \$0 zero-DB fallback for unpaired public visitors on `https://quarktutor.org/wall`.
  - Add a three-tier `Sulafat` TTS cache (`public/wall-audio/` → local `.speech-cache/` → Cloudflare R2 `speech/sulafat/<hash>.mp3`, linked in `content_items` and metered in `spend_ledger`) so every Commons phrase (including Hawaiian-IPA `<phoneme>` SSML clips) is synthesized once globally and served at \$0 egress without ever bloating Postgres.

---

## 23 December 2026: Released to `main` (`b54e72d`)

- **Released to `main`, 23 December 2026:** live multi-provider answer judge, hints-never-answers and turn persistence (`docs/judge-persistence-slice.md`, plus the prior release's records commit `dcfed8e`, 8 commits fast-forwarded `6ec418e..b54e72d`). Brandon typed `/wwc:job docs/judge-persistence-slice.md` to start the job, `/wwc:release` cleanly at the plate (07:34), and `"Go"` at the release stop (08:23). The push changed no migration, so it started no migrations run. On `https://quarktutor.org` the judge answers by the word rule and calls no model: Vercel holds no model key, and no device is paired.

---

## 23 December 2026: A turn commit without a transaction, the failover reserve, turn timing, and the judge job's other builder's calls

Builder's calls, made in the judge and turn persistence job on 23 December 2026 and said at its plate (`docs/reports/2026-12-23-judge-persistence.md`). Brandon typed `/wwc:job docs/judge-persistence-slice.md` to start the job and `/wwc:release` at the plate at 07:34, clean, with no failure named.

- **The turn commit is a compare-and-swap, not one transaction (replaces the brief's "atomic turn commit"):** the Data API has no transaction that spans tables, and the brief adds no migration, so no database function either. Everything is checked before anything is written; the state is saved only if `revision` is still the one expected, so of two commits for the same revision exactly one wins; the turn's row follows, and the state is put back if it fails; the skill ladder, the review queue and the session's end are logged, not fatal, if they fail. A server dying between the state and the turn's row is not covered.
- **A provider with a backup behind it is cut off 1,000 ms before the budget ends (replaces a cut-off at exactly 900 ms):** a timer fires a few milliseconds late, so at 900 ms the backup was left 886 ms and skipped for having under 900. The brief's rule that a backup is tried only with 900 ms or more is unchanged.
- **A turn is timed from the question being shown to the child's answer (replaces timing up to the verdict):** with a live judge, the judge's own second counted as the child's thinking, and a rushed answer no longer read as rushed (rule 4).
- **`QUARK_JUDGE_PROVIDER=anthropic` or `gemini` uses that provider alone;** only `auto` fails over. The brief's sentence could also be read as naming the primary.
- **The judge's reasoning never leaves the server and is not stored:** `0001` has no column for it.
- **A session is one device's sitting for the day,** by the family's clock, resumed across tiles. It ends as `rushing` at four rushed turns, as `done_today` when every tile on the wall is finished, and as `child_left` when the page is left or an old open session is found at the next boot. The brief named the three reasons, not when each applies.
- **The skill ladder only moves up,** and the review queue is a plain interval ladder for now (the next day, 2.5 times longer on each pass, halved on a lapse), not FSRS. `p_known` and `difficulty` are left untouched, and a failed review counts a lapse without moving `place` down.
- **`gemini-3.5-flash-lite` is Gemini's default** (Google lists it as stable; `gemini-3.1-flash-lite` took 2 to 3 seconds in a probe), `claude-haiku-5-5` is Anthropic's, and a model with no price in `kernel/model/prices.ts` is refused. No temperature is sent: Haiku 5.5 rejects sampling parameters on API version `2026-10-21`.
- **One answer is judged at a time:** the submit button reads "One moment…" while the judge has an answer, and a second answer is ignored.
- **The `hint` line shows the question after its colon:** "Good thinking. Now, the question:" followed by the question.
- **The device cookie is not accepted on a request another site caused** (`Sec-Fetch-Site: cross-site`); a bearer token is.
- **A paired screen saves turns only for a Cartridge that has a row in `cartridges`;** a tile with none runs as a preview on that screen.
- **`docs/02`'s Section 3** now lists `cardText` and `rubric` on `cartridge:judge` and the five verdicts on `kernel:judgeResult`.

---

## 23 December 2026: Multi-provider answer judge (Anthropic + Gemini failover), conversational hints, calm rushing stop, and device-gated persistence

- **Dual-provider judge with automatic failover (*Before the job*):** Configured both `ANTHROPIC_API_KEY` (`claude-haiku-5-5`) and `GEMINI_API_KEY` (current stable Gemini Flash / Flash-Lite under the billing-enabled `Quark` Google Cloud project so Paid-tier zero-training privacy applies) in local untracked environment configuration. `kernel/model/` supports both providers natively with automatic failover within the 3-second turn budget and final fallback to `judgeByWordRule` so a single-vendor outage never interrupts a child's session (Brandon, 23 Dec 2026: *"let's keep going with the multi-provider answer judge... okay, both API keys are saved"*).
- **Live LLM text never reaches a child; stepping-stone hint verdicts and calm rushing pause:**
  - The judge returns strictly `{ verdict, reason }` (`right | close | hint | not_yet | not_a_guess`); `reason` is stored only for guardians, and the child sees/hears only pre-written card clues and calm feedback lines.
  - When a child answers a stepping-stone clue (`verdict = "hint"`), the Cartridge responds *"Good thinking. Now, the question:"* without burning the next clue; when all clues are used, the final step hands off warmly to a person.
  - Two rushed guesses (`< 1.2s`) show a calm *"Take your time and think it through before answering."* Four rushed guesses calmly close the tile and mark `sessions.ended_reason = 'rushing'` with zero scolding.
  - Unpaired public visitors on `https://quarktutor.org/wall` stay on the \$0 word-rule matcher (zero Vercel secrets), while local dev and paired-device sessions use the real multi-provider judge and persist turns + spend to `quark-tutor` Postgres.

---

## 23 December 2026: Released to `main` (`6ec418e`)

- **Released to `main`, 23 December 2026:** test Supabase project, R2 bucket and the storage plumbing between them (`docs/supabase-r2-slice.md`, plus the prior release's records commit `e9fc37a`, 9 commits fast-forwarded `430c5f6..6ec418e`). Brandon typed `/wwc:job docs/supabase-r2-slice.md` to start the job (22 Dec), `/wwc:release` cleanly at the plate (23 Dec, 05:07), and `"go"` at the release stop (05:15). The push ran the migrations workflow's live job for the first time (run `51366209109`, success): with no live database and no `SUPABASE_DB_URL_LIVE`, it ran the tests and the typecheck and applied nothing.

---

## 23 December 2026: Explicit Data API grants, Row-Level Security on every partition, and a throwaway sign-in in the storage smoke

Builder's calls, made in the storage plumbing job on 22 December 2026 and said at its plate (`docs/reports/2026-12-22-supabase-r2.md`). Brandon typed `/wwc:release` at the plate at 05:07 on 23 December 2026, clean, with no failure named.

- **`0001` carries explicit grants (replaces the brief's assumption that Supabase exposes a new table by default):** `anon` holds nothing, `authenticated` holds `select` on the 22 tables, and `service_role` holds `select`, `insert`, `update` and `delete`. Since 30 May 2026 a new Supabase project lets no role reach a `public` table over the Data API until a migration grants it, the secret key included. The posture is the one Quark v1 settled in its own grants migration (read only). So a bare publishable key is refused outright, "0 rows without error" holds for a signed-in caller, and a client write is refused at the grant, before Row-Level Security.
- **Row-Level Security is on the 13 month partitions as well as the 22 tables:** each partition is a `public` table in its own right, and the parent's policy does not cover a partition queried directly. Every month added later needs its own `enable row level security`.
- **Every new table needs its own grant and its own `enable row level security`, in the migration that creates it.** `0001` ends with a check that fails the migration if a `public` table lacks Row-Level Security, if `anon` holds any table privilege, or if `authenticated` holds more than `select`.
- **The storage smoke signs in one throwaway user:** `zz-storage-smoke-<uuid>@quarktutor.org`, a made-up address, created already confirmed through the admin API and deleted in cleanup. With `anon` holding nothing, only a signed-in caller can show the Row-Level Security result.
- **`enforce_curriculum_unit_skill_keys()` is `security definer`,** so it always reads the parent Cartridge whatever Row-Level Security shows the writer; clients cannot call it.
- **R2 requests ask for stored bytes as they are** (`accept-encoding: identity`, unsigned): with fetch's default gzip offer, R2 answered `HEAD` for a text object with no `Content-Length`.
- **`docs/02`'s Design Rule (replaces "every Cartridge maps onto at least one canonical skill"):** every rigorous Cartridge (`practice`, `course`, `benchmark`) does; a Wonder Wall `exploration` Cartridge may name none.

---

## 22 December 2026: Dedicated test Supabase + Cloudflare R2 setup, multi-domain tagging, and full-table RLS

- **Dedicated `quark-tutor-test` Supabase (Free org) and Cloudflare R2 `quark-tutor-test` bucket (*Before the job*):** Set up `quark-tutor-test` inside a separate \$0 Free Supabase organization (`us-west-2`, leaving Quark v1's \$25/mo Pro org completely untouched), saved `SUPABASE_DB_URL_TEST` on GitHub (`quark-tutor/quark-tutor`) with a `main`-only `supabase-live` environment rule, and created a dedicated Cloudflare R2 `quark-tutor-test` bucket (`WNAM`, bucket-scoped Read & Write token + `r2.dev` public development URL) so the storage plumbing slice verifies both Postgres and R2 end-to-end (Brandon, 22 Dec 2026: *"1 we can set up both supabase and cloudflare so the brief has both available."*).
- **Multi-domain / multi-subject array tagging on skills, cartridges, and curriculum units:** Real topics rarely fit cleanly into one domain box (e.g., *Pont du Gard* spans Roman history, European geography, and structural physics). Use `text[]` array columns (`domains` and `subject_tags`, indexed with `GIN`) across `skills`, `cartridges`, and `curriculum_units` rather than a single rigid domain/subject column, paired with `cartridges.kind` (`'exploration' | 'practice' | 'course' | 'benchmark'`), optional `skill_keys` on `'exploration'` units, `children.omakase_tier` (`'appetizer' | 'focused' | 'full'`), `'not_yet' | 'practicing' | 'checked' | 'verified'` on `skill_states.place`, `learning_events` monthly partitions through `2027-12`, and Row-Level Security enabled on every `public` table (Brandon, 22 Dec 2026: *"2. those schema look fine. there's a good chance that some topics will have multiple subject types. rarely does information fall cleanly into just one domain"*).

---

## 21 December 2026: Released to `main` (`430c5f6`)

- **Released to `main`, 21 December 2026:** live Vercel deployment, canonical metadata and domain redirects (`docs/vercel-launch-slice.md`, plus the prior release's records commit `f05a80e`, 6 commits fast-forwarded `b1d908f..430c5f6`). Brandon typed `"go"` with two additions at Stop 1, `"/wwc:release"` at Stop 2 (21:09), and `"Go"` at the release stop (21:13). This is the third and last slice of *The public website (quarktutor.org)*, so the project is live.

---

## 21 December 2026: `https://quarktutor.org` is the one canonical address, on Vercel with no secrets

- **One canonical address:** `https://quarktutor.org` (bare apex, no `www.`). `www.quarktutor.org`, `quark-tutor.org`, `www.quark-tutor.org`, `quark-ai.org` and `www.quark-ai.org` all `301` to it (`docs/vercel-launch-slice.md`, *Decided already*).
- **No secret environment variables on Vercel in this phase:** the 42 `/wall` clips play from `public/wall-audio/` at `$0`, and paid cloud speech stays paused in production (same brief).
- **Two additions at Stop 1:** Brandon typed *"go — also set the GitHub repository homepage link to https://quarktutor.org and commit .claude/settings.json by name."* The homepage link had pointed at `quark-tutor.vercel.app`.
- **Builder's call, said at Stop 1:** the `noindex` rule uses Next's documented `host` match in place of the brief's `header` match on `host`. It covers the same addresses and also ignores a port or capital letters.

---

## 8 December 2026: Released to `main` (`b1d908f`)

- **Released to `main`, 8 December 2026:** Wonder Wall preview showcase (`docs/wall-showcase-slice.md`, plus the prior release's records commit `31dd90a`, 9 commits fast-forwarded `b019812..b1d908f` on `https://github.com/quark-tutor/quark-tutor`). Brandon typed `"Go"` at Stop 1, directed Fix Rounds 1 & 2 from *Your look*, typed `"/wwc:release"` cleanly at Stop 2 (*Your look*, `04:51`), and typed `"go"` at the release stop (`05:00`).

---

## 8 December 2026: Calm unhighlighted reading, wide museum-scale Wonder Wall layout, auto-sizing iframe, and forgiving preview matching

- **Calm printed-page reading (replaces moving yellow Read-Along highlighting):** Following direct child feedback at *Your look* (7 Dec 2026) that moving `#ffe58f` yellow phrase highlighting during playback is distracting and unwanted, removed active-phrase yellow highlighting across all Cartridges so card text stays completely still and calm like a printed page while *"Read it to me"* / *"Stop"* plays `Sulafat` cleanly over HTTP `206` byte-range audio.
- **Wide screen, large immediate artwork, click-to-zoom, and zero trapped inner scrollbar (replaces `960px` shell, `290px` image cap, and fixed `580px` iframe height):** Widened `.shell` to `1200px`, raised default `.visual-img` cap to `520px` (with tighter frame padding, cropped `1280×628` Bach BWV 1087 close-up on `Listen`, and inline click-to-zoom on every Inquiry card), and added `ResizeObserver`-driven `cartridge:resize` messages so `KernelShell` dynamically sizes each iframe to fit its card cleanly without a trapped scrollbar (Fix Rounds 1 & 2, 7 Dec 2026).
- **Plain-English `Listen` Layer 2 with audible clash comparison, clean clues, and forgiving `$0` matching:** Replaced music-theory jargon in `Listen` Layer 2 with a direct audible comparison (`Play Two-Voice Round` beside `Play a Clashing Tune`), removed the misdirected status banner underneath `#clues`, and upgraded `judgeByWordRule` with contraction expansion, stop-word filtering, stemming, and concise concept groups so natural human answers pass reliably on the `$0` public preview (Fix Round 1, 7 Dec 2026).
- **Stop 2 (*Your look*) accepted:** Brandon typed `"/wwc:release"` cleanly at `04:51` (`2026-12-08`), passing Fix Round 2 checks 1–3 across calm unhighlighted reading, wide `1200px` / large `520px` artwork + click-to-zoom, and auto-sized zero-scrollbar cards.

---

## 7 December 2026: Wonder Wall public showcase (`/wall`) — real public-domain art & technology images and pre-baked reading voice

- **Showcase priceless art and human engineering with real images and real voice:** Before pointing `quarktutor.org` live, upgrade the `/wall` preview so visitors experience real public-domain museum art, photography, and classic book illustration (served from Quark's own origin inside the Cartridge sandbox with license attribution and zero third-party image requests) alongside pre-generated static `Sulafat` Read-Along audio (`public/wall-audio/`) at \$0 runtime API cost.
- **Clean-English public sample cards (Hawaiian TTS tracked as its own bug):** Replace the `Wonder` Hawaiian lava card (and clear Hawaiian terms from the public `/wall` sample cards) so `Sulafat` pronounces every word on the public showcase cleanly, while tracking ʻŌlelo Hawaiʻi TTS pronunciation tuning separately in `docs/bugs.md` ahead of family changeover (Brandon, 7 Dec 2026: *"yes i agree 100% on your plan for giving the visitors the real pictures and real reading voices... Many of the greatest works of art, and many of humanities deepest expressions of technology are freely available online for everyone to see and learn from... if we show parents a cartidge showing fantastic technology, and priceless art, the difference is obvious and easy to see"*).

---

## 7 December 2026: Released to `main` (`b019812`)

- **Released to `main`, 7 December 2026:** Public mission & living research website framework (`docs/website-framework-slice.md`, 5 commits fast-forwarded `9c191f6..b019812` on `https://github.com/quark-tutor/quark-tutor`). Brandon typed `"go"` at Stop 1, sent Stop 2 chat revisions, typed `"/wwc:release"` cleanly at Stop 3 (*Your look*, `12:36`), and typed `"go"` at the release stop (`13:41`).

---

## 7 December 2026: Crisp Wikipedia-clean public site, conclusions-first `/research`, `/beliefs` tab, and local-only report screenshots

- **Wikipedia-clean public aesthetic (replaces beige/forest-green blog theme on public pages):** Public pages (`/`, `/research`, `/research/[slug]`, `/beliefs`) use a crisp `#ffffff` white background, `#202122` ink, light gray structural borders (`#eaecf0` / `#c8ccd1` / `#a2a9b1`), `#3366cc` link blue, and an information-first wider layout so design stays out of the way of content; `/wall`'s distraction-free `#f4f0e6` kid screen stays untouched (Stop 2 chat feedback, 7 Dec 2026).
- **Keep report verification screenshots local/gitignored:** Binary PNGs are kept locally for inspection under `docs/reports/` and ignored via `docs/reports/**/*.png` in `.gitignore`, never committed to the public repository (Stop 2 chat feedback, 7 Dec 2026).
- **Positive, opportunity-first home page framing:** Open `/` with Wikipedia cadence (`"Welcome to Quark, the open-source tutor anyone can train."`), frame Quark positively around cognitive science and honoring parents' belief systems (removing negative lists of subscription funnels, countdown timers, and game loops), and lead with *"1. The opportunity"* (one-on-one and small-group tutoring outperforming one-pace classrooms at a fraction of marginal cost) alongside Kernel + Cartridges + Commons, Omakase appetite choices, and the honest 80% / 20% contract (Stop 2 chat feedback, 7 Dec 2026).
- **Flip `/research` upside-down (conclusions first):** Open `/research` directly with Quark's 8 Core Design Principles (*1. Minimalist kid screens* through *8. Respect the 80% / 20% off-screen split*), backed by 8 individual, concise concept entries that open with their conclusion and why they matter to Quark plus clickable outbound primary links (DOI / NBER / Google Scholar) rather than long book-report essays (replaces the two-essay audit layout from earlier on 7 Dec 2026).
- **Top-level `/beliefs` tab:** Add `/beliefs` to primary navigation (`Mission · Research · Beliefs · Wonder Wall · GitHub`) explaining why hidden worldviews break trust in education, stating Quark's non-negotiable anti-brainwashing floor (Rule 1), and detailing parent authority over contested topics (Belief Quiz, timing & perspective choices, equal co-guardian say, unilateral one-tap blackballs, disagreements defaulting to parent-led at home, and guardian review before anything reaches a child) (Stop 2 chat feedback, 7 Dec 2026).
- **Stop 3 (*Your look*) accepted:** Brandon typed `"/wwc:release"` cleanly at `12:36` (`2026-12-07`), passing checks 1–5 across `/`, `/research`, concept pages, `/beliefs`, and `/wall`.

---

## 7 December 2026: Living research audits, "demonstrate first, then hint, then test cold", and moving the preview to `/wall`

- **Start `/research` as an extensible living audit framework with two initial audits:** Rather than waiting to audit every claim at once, launch the website framework with a structured `/research` section holding our first two peer-reviewed audits—**(1) How Minds Build Durable Capability** (Fluid vs. Crystallized Intelligence, Working Memory, Automaticity, and ZPD) and **(2) When to Demonstrate vs. When to Hint vs. When to Test Cold**—so additional audits drop straight into the framework as we examine them (Brandon, 7 Dec 2026: *"we don't need to audit all of our educational claims just yet. just a couple is enough to get the framework of the website up, and then we can add our audits as we do them"*).
- **Refining Rule 3 ("Hints, never answers") with explicit demonstration first:** `"Hints, never answers"` applies during practice after a skill has been taught, not when introducing brand-new secondary knowledge. Sometimes demonstrating/modeling explicitly first is the right teaching method before asking questions and giving hints, followed by zero hints on mastery checks (Brandon, 7 Dec 2026: *"there are things like 'hint don't tell' which we've made core requirements but probably need a deeper dive. because as it turns out I don't think it's always true. sometimes demonstrate first is the appropriate teaching method, then we ask questions"*).
- **Split website build from DNS cutover, and move Wonder Wall preview to `/wall`:** Make `/` the plain-spoken public home page, `/research` the living evidence framework, and `/wall` the interactive Wonder Wall preview (with unauthenticated cloud speech calls gated in production so public web visitors cannot run up an API bill), followed by a separate slice to connect Vercel and point `quarktutor.org`, `quark-tutor.org`, and `quark-ai.org`.

---

## 7 December 2026: Exploration vs. Rigorous Subject Cartridges, Omakase Dial, Standardized Benchmarks, and the Honest 80/20 Website

- **Research-grounded, zero-hype public website (`quarktutor.org`):** Instead of commercial recurring-revenue hooks or fake scarcity, `quarktutor.org` will publish a rigorous, plain-English **Problem & Research** foundation auditing Quark's assumptions against peer-reviewed cognitive science—covering Fluid vs. Crystallized Intelligence (CHC theory), Working Memory & Cognitive Load (Baddeley / Sweller), Automaticity, the Zone of Proximal Development (Vygotsky / optimal challenge band), why unguarded AI harms learning as a crutch while guarded Socratic AI + unassisted retrieval builds durable skill (Bastani et al. 2025; Koedinger KLI; Dunlosky et al. 2013), and the honest pros and cons of different approaches.
- **Wonder Wall vs. Subject Cartridges + the Omakase appetite lever:**
  - **The Wonder Wall (`Look · Wonder · Listen · World · Story`)** is pure exploration to spark appetite for learning—no syllabus, no time limits, no pass/fail tests.
  - **Rigorous Subject Cartridges (`Biology`, `American History`, `Fractions`, `Writing`, etc.)** teach thorough, cumulative sequences atop shared Cartridge engines (`Math`, `Reader`, `Write`, `Course`, `Keep`) with unassisted checks (`hints_used = 0`) and spaced delayed recall (`review_queue`).
  - Parents set one **Omakase appetite lever** for how much they want the chef to bring: *Appetizer* (~10–15%: Wonder Wall curiosity), *Focused / "Wonder Wall + Salmon"* (~25–40%: Wonder Wall + chosen rigorous subjects), or *Full 12-Course Omakase* (~80%: full grade-level homeschool curriculum spine).
- **External standardized benchmarks over self-grading:** Meaningful proof of understanding should rest on well-defined outside yardsticks—such as annual normed homeschool achievement standards (e.g., Iowa/SAT-10/MAP benchmarks used in states like Hawaiʻi at grades 3, 5, 8, and 10), public psychometric banks (NAEP/TIMSS), and later CLEP/AP—supported over time by dedicated, unhinted **Standardized Benchmark Cartridges** rather than self-flattering internal badges alone.
- **Radical up-front honesty on the 80% / 20% contract:** State clearly to parents and contributors that research suggests a well-built AI tutor can carry up to **~80%** of a complete academic education (while being honest that Quark sits near ~10–15% today as the community builds out the 80%), that using Quark for 10–20% is completely welcome, and that reaching **100%** for full homeschooling and standardized exam readiness requires the **20% off-screen** (paper scratchwork & handwriting, physical chapter books, hands-on kitchen-table labs/art/music, and real human handoffs and community).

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
