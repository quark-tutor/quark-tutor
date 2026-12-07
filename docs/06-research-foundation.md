# 06 — Living Research Foundation (`quarktutor.org/research`)

**Purpose:** Quark Tutor does not publish ed-tech marketing slogans. Every core assumption in the platform is openly audited against peer-reviewed cognitive science—pros, cons, competing biases, and places where the evidence forces us to change our own design.

This document mirrors the typed web registry in [`content/research/audits.ts`](../content/research/audits.ts) (rendered at `/research` and `/research/[slug]`).

---

## How to add a new audit (Audit #3+)

1. Append one typed `ResearchAudit` object to `RESEARCH_AUDITS` in [`content/research/audits.ts`](../content/research/audits.ts) following the five-part template below:
   - **The Claim / Question**
   - **How the Cognitive Mechanism Works**
   - **What Peer-Reviewed Evidence Shows** (real citations & effect sizes)
   - **Pros, Cons & Competing Biases**
   - **How This Shapes (or Changes) Quark's Design**
2. Mirror the audit summary and citations in this file (`docs/06-research-foundation.md`) and remove its item from the Open Questions Queue if completed.
3. Run `npm test` and `npm run typecheck` — `content/research/audits.test.ts` automatically verifies unique slugs, sequential numbering, required sections, and citation links, and Next.js automatically generates `/research/<slug>` with zero layout changes.

---

## Audit 1 — Building Useful Intelligence: Crystallized Knowledge, Working Memory, Automaticity & the Zone of Proximal Development

- **Web route:** `/research/building-useful-intelligence`
- **Audited:** 7 December 2026
- **Status:** Foundational mechanism
- **One-line conclusion:** Useful intelligence is built by moving rich, organized knowledge and fluent core skills into long-term memory—not by brain-training games or flashy screens.

### 1. The Claim / Question
What does it actually take to build durable, useful intelligence in a child—and why do so many classrooms and ed-tech apps fail to produce it?

### 2. How the Cognitive Mechanism Works
- **Fluid ($G_f$) vs. Crystallized ($G_c$) Intelligence (CHC Theory):** Abstract brain-training puzzles barely budge raw fluid processing speed, yet expanding organized domain knowledge ($G_c$) steadily raises what a child can comprehend, compare, and solve.
- **Working Memory (~3–5 items) vs. Long-Term Memory:** Conscious Working Memory holds roughly 3–5 novel items at once before pieces fall off the edge; Long-Term Memory is effectively unlimited. Learning binds separate pieces into chunks in long-term memory so a whole concept later occupies one slot on the desk.
- **Automaticity:** Until decoding words or recalling core arithmetic facts is fluent, low-level mechanics occupy the whole 3–5 item workbench, crowding out reading comprehension and multi-step reasoning.
- **Scarborough's Reading Rope & Background Knowledge:** Past early decoding (grades 2–6), reading comprehension depends heavily on world knowledge, vocabulary, and morphology rather than generic "find the main idea" worksheets.
- **Zone of Proximal Development (Optimal Challenge Band):** Learning peaks near the edge of current mastery (~80–85% success / ~15% challenge)—neither coasting nor drowning.
- **Screen clutter & passive skimming:** Badges, streaks, autoplay feeds, and noisy menus inject extraneous cognitive load that steals the exact working-memory slots learning requires.

### 3. Peer-Reviewed Evidence
- **Carroll (1993); McGrew (2009); Melby-Lervåg & Hulme (2013, *Developmental Psychology*):** CHC consensus on $G_f$ and $G_c$; meta-analysis of 23 working-memory training studies finds near-zero far transfer to general reasoning or school achievement ($d \approx 0.00$–$0.09$).
- **Cowan (2001, *Behavioral and Brain Sciences*); Baddeley (2000, *Trends in Cognitive Sciences*); Sweller, Ayres & Kalyuga (2011):** Working-memory capacity sits near $4 \pm 1$ unfamiliar chunks; cutting extraneous interface clutter directly improves schema acquisition.
- **LaBerge & Samuels (1974, *Cognitive Psychology*); Logan (1988, *Psychological Review*):** Automaticity shifts low-level operations to direct retrieval, freeing finite attention for higher-order comprehension.
- **Recht & Leslie (1988, *Journal of Educational Psychology*); Scarborough (2001):** Weak readers with strong baseball knowledge outperformed strong readers without baseball knowledge on a baseball text; Scarborough's Reading Rope links decoding to background knowledge and vocabulary.
- **Vygotsky (1978); Bjork (1994); Wilson et al. (2019, *Nature Communications*):** ZPD and desirable difficulties operationalized near an ~85% accuracy / ~15% error sweet spot.

### 4. Pros, Cons & Competing Biases
- **Pros:** Gives builders a single testable engineering rule—protect working memory, build rich knowledge, automate core tools, and stay near each child's real edge.
- **Cons & limits:** ZPD shifts hour by hour; automaticity without meaning becomes joyless rote drill; facts without real books and conversation become brittle trivia; screens never replace paper reading or embodied experience.
- **Competing biases:** Romantic discovery underestimates working-memory limits; rigid traditionalism undervalues curiosity; commercial ed-tech mistakes dopamine engagement for learning.

### 5. How This Shapes Quark's Design
- Distraction-free kid screens (`Back to wall` only at top inside an open Cartridge; zero streaks, badges, or sidebars).
- Wonder Wall (`Look · Wonder · Listen · World · Story`) builds broad background knowledge feeding the Reading Rope.
- Concrete simulation Cartridges (`Boat` and future math engines) build meaningful automaticity.
- Per-skill edge tracking plus *"lower the doorstep, never mandate"* on avoided tiles, bounded by the honest 80% / 20% off-screen contract.

---

## Audit 2 — "Hint, Don't Tell" Examined: When to Demonstrate First, When to Hint, and When to Test Cold

- **Web route:** `/research/demonstrate-hint-test`
- **Audited:** 7 December 2026
- **Status:** Refines Founding Rule #3
- **One-line conclusion:** "Hint, don't tell" is wrong on brand-new skills (demonstrate first), right during guided practice (prevent the AI crutch), and insufficient for mastery (test cold after a delay).

### 1. The Claim / Question
Quark's original Founding Rule #3 says *"Hints, never answers — the child guesses first."* Does cognitive science actually support using *"hint, don't tell"* everywhere?

### 2. How the Cognitive Mechanism Works
- **Biologically Primary vs. Biologically Secondary Knowledge (Geary):** Spoken language develops naturally; reading, fractions, algebra, and formal writing are cultural inventions. Forcing novices to guess an unseen secondary rule wastes working memory on blind trial-and-error.
- **Worked-Example Effect → Fading → Expertise Reversal (Sweller; Kalyuga):** Explicit worked examples help novices form an initial schema; once familiarity grows, keeping heavy guidance slows learners down, so scaffolding must fade into independent attempts.
- **Knowledge–Learning–Instruction (KLI) Framework (Koedinger, Corbett & Perfetti):** Facts, procedural rules, and conceptual principles require different teaching events.
- **The AI Crutch vs. Cold Unassisted Retrieval:** Unguarded answer-giving creates an illusion of competence that collapses when the tool is removed; hints are also training wheels that must drop to zero (`hints_used = 0`) after a delay to verify genuine mastery.

### 3. Peer-Reviewed Evidence
- **Geary (2008, *Educational Psychologist*); Sweller & Cooper (1985, *Cognition and Instruction*); Kirschner, Sweller & Clark (2006, *Educational Psychologist*):** On novel biologically secondary material, worked examples outperform unguided discovery/guessing in learning speed, accuracy, and transfer.
- **Kalyuga, Ayres, Chandler & Sweller (2003, *Educational Psychologist*); Koedinger, Corbett & Perfetti (2012, *Cognitive Science*):** Expertise Reversal proves initial explicit guidance must fade as schemas form; KLI maps knowledge types to tailored instructional events.
- **Bastani et al. (2025, *PNAS*, RCT of ~1,000 high school math students):** Unguarded AI boosted practice **+48%** but reduced subsequent unassisted exam scores by **-17%** compared with no AI; a safeguarded hint-giving AI boosted practice **+127%** and prevented the -17% exam harm.
- **VanLehn (2011, *Educational Psychologist*):** Human 1-on-1 tutoring averages **$d = 0.79$**; step-based tutoring systems achieve **$d = 0.76$**; answer-only systems reach only **$d = 0.31$**.
- **Dunlosky et al. (2013, *Psychological Science in the Public Interest*):** Unassisted practice testing (retrieval) and distributed spacing are the only two High Utility techniques across domains.
- **Kulik & Fletcher (2016, *Review of Educational Research*, 50 ITS evaluations):** Tutoring gains appear much larger on self-made local tests (median **$d \approx 0.73$**) than on independent external standardized tests (**$d \approx 0.13$–$0.37$**).

### 4. Pros, Cons & Competing Biases
- **Pros:** Replaces false either/or dogma with a clear three-phase progression; avoids both novice overload and the AI crutch; insists on outside benchmarks instead of self-grading.
- **Cons & limits:** Long worked examples invite passive watching unless paired immediately with active attempts; timing the fade is delicate; cold checks must stay calm and non-punitive; even safeguarded hints still require unassisted transfer practice to lift exam scores above baseline.
- **Competing biases:** Pure Socratic dogma strands novices; pure lecture skips effortful retrieval; commercial ed-tech keeps hints generous and grades its own homework to keep dashboards green.

### 5. How This Shapes (and Changes) Quark's Design
- **Direct refinement of how Rule #3 applies in rigorous Subject Cartridges** (while keeping the Wonder Wall purely exploratory, with zero tests):
  1. **Phase 1 — Introduce (Demonstrate First):** Show a clean worked example (`mode = 'teach'`) before asking the child to perform a brand-new biologically secondary procedure.
  2. **Phase 2 — Guided Practice (Hint, Don't Tell):** Child attempts first (`mode = 'practice'`), step-level Socratic hints prevent the AI crutch and fade over time, STT never receives answer-key biasing, and the final rung hands off to a parent.
  3. **Phase 3 — Mastery Verification (Test Cold + Delayed Recall):** Separate unassisted checks (`mode = 'check'`, `hints_used = 0`) spaced via `review_queue` and benchmarked over time against independent external standardized exams (Iowa/SAT-10/MAP, NAEP/TIMSS, later CLEP/AP).

---

## Open Questions Queue (Next to Audit)

1. **Game mechanics that teach vs. entertainment hooks** — intrinsic mathematical simulations vs. extrinsic streaks, points, and overjustification.
2. **Oral reading fluency, synchronized read-along & silent screen reading** — where synchronized read-along helps vs. where physical paper books beat screens for deep comprehension.
3. **External standardized benchmarks for honest homeschool verification** — aligning mastery verification to outside norms without narrow test-prep gaming.
4. **Handwriting, paper scratchwork & the non-negotiable off-screen 20%** — translating embodied off-screen learning science into practical family routines.
