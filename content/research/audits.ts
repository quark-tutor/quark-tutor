import type { OpenResearchQuestion, ResearchAudit } from "./types";

/**
 * Living research registry for `/research` and `/research/[slug]`.
 *
 * Adding Audit #3+ later requires appending one typed `ResearchAudit` entry below
 * (and mirroring it in `docs/06-research-foundation.md`). Routes, index cards,
 * static params, and structural tests pick it up automatically.
 */
export const RESEARCH_AUDITS: readonly ResearchAudit[] = [
  {
    slug: "building-useful-intelligence",
    number: 1,
    title:
      "Building Useful Intelligence: Crystallized Knowledge, Working Memory, Automaticity & the Zone of Proximal Development",
    shortTitle: "Crystallized Knowledge, Working Memory, Automaticity & ZPD",
    dateAudited: "7 December 2026",
    statusLabel: "Foundational mechanism",
    summary:
      "How fluid reasoning, crystallized knowledge, a 3–5 item working-memory desk, automaticity, reading background knowledge, and the optimal challenge band fit together as one cognitive mechanism—and why screen clutter and passive skimming work directly against it.",
    verdictOneLine:
      "Useful intelligence is built by moving rich, organized knowledge and fluent core skills into long-term memory—not by brain-training games or flashy screens.",
    claim: {
      question:
        "What does it actually take to build durable, useful intelligence in a child—and why do so many classrooms and ed-tech apps fail to produce it?",
      context: [
        "Most parents want the same thing for their children: not trivia memorization, and not shiny app badges, but genuine capability—the ability to read a complex book, reason clearly through an unfamiliar problem, explain an idea in plain words, and keep learning independently.",
        "Commercial tutoring platforms routinely promise to 'boost brainpower' or 'make learning effortless' through gamified drills and animated rewards. Meanwhile, one-pace classrooms have to aim at the middle of 25 children at once, leaving the top third waiting and the bottom third lost.",
        "Before writing software for children, Quark Tutor has to ground itself in how human memory and reasoning actually work according to replicated cognitive science—not intuition or marketing slogans.",
      ],
    },
    mechanism: {
      intro:
        "Five well-established findings in cognitive psychology are often taught in separate university departments, yet in a real child sitting at a table they operate as one single machine:",
      pillars: [
        {
          name: "1. Fluid vs. Crystallized Intelligence (Cattell–Horn–Carroll Theory)",
          summary: "You cannot reliably hack raw processing speed, but deep knowledge multiplies reasoning.",
          detail:
            "Psychometrics distinguishes Fluid Intelligence (Gf — reasoning through novel patterns on the spot) from Crystallized Intelligence (Gc — the organized web of facts, vocabulary, mental models, and procedures stored in long-term memory). Decades of testing show that abstract 'brain-training' puzzles barely budge fluid intelligence at all. Yet expanding a child's crystallized knowledge steadily raises what they can comprehend, compare, and solve in the real world.",
        },
        {
          name: "2. The 3–5 Item Working-Memory Desk vs. Long-Term Memory",
          summary: "Working memory is tiny and fragile; long-term memory is vast and durable.",
          detail:
            "When a child encounters unfamiliar material, conscious attention—Working Memory—holds only about 3 to 5 independent items at a time before pieces drop off the edge. Long-Term Memory, by contrast, has no practical size limit. Learning happens when separate pieces bind together into a single organized schema in long-term memory so that an entire idea later occupies just one slot on the working-memory desk.",
        },
        {
          name: "3. Automaticity Frees the Workbench",
          summary: "Fluent basic skills are the launchpad for higher-order thinking, not its enemy.",
          detail:
            "If a nine-year-old still has to sound out every second word or skip-count 7 × 8 on their fingers, those mechanics fill the entire 3–5 item desk, leaving zero room to follow a paragraph's argument or plan a multi-step word problem. When decoding and core number facts become automatic, conscious attention opens up for meaning, judgment, and creativity.",
        },
        {
          name: "4. Background Knowledge & Scarborough's Reading Rope",
          summary: "Past early phonics, reading comprehension rests heavily on what a child already knows.",
          detail:
            "Reading is not one generic skill. Scarborough's Reading Rope models skilled reading as two braided strands: Word Recognition (phonemic awareness, decoding, sight familiarity) and Language Comprehension (background knowledge, vocabulary, morphology, and verbal reasoning). Once decoding clicks in grades 2 through 6, a child's ability to understand a new chapter depends far more on their web of world knowledge and word roots than on generic 'find the main idea' worksheets.",
        },
        {
          name: "5. The Zone of Proximal Development (Optimal Challenge Band)",
          summary: "Growth peaks right at the edge of current mastery—neither bored nor drowning.",
          detail:
            "Vygotsky called the narrow band between what a child can already do alone and what they cannot yet do even with help the Zone of Proximal Development (ZPD). Modern learning theory operationalizes this as a sweet spot around roughly 80–85% success (about a 15% challenge/error rate): hard enough to force active mental effort, clear enough to keep working memory from collapsing into frustration.",
        },
        {
          name: "6. Why Screen Clutter and Passive Skimming Degrade the Machine",
          summary: "Extraneous visual noise steals the exact 3–5 slots learning needs.",
          detail:
            "Every flashing coin counter, streak flame, sidebar notification, animated mascot, or split-attention menu consumes working-memory slots that belong to the idea being learned (extraneous cognitive load). Worse, algorithmic feeds train fast, shallow scanning rather than sustained retrieval—producing the feeling of familiarity while leaving almost nothing durable in long-term memory.",
        },
      ],
    },
    evidence: {
      intro:
        "This model is not a speculative edu-trend; each link in the chain rests on replicated empirical studies and large meta-analyses:",
      findings: [
        {
          label: "Knowledge multiplies reasoning; 'brain-training' apps do not",
          detail:
            "CHC psychometric syntheses confirm Fluid (Gf) and Crystallized (Gc) abilities as core dimensions of human cognitive capability, with domain knowledge strongly predicting real-world comprehension and problem solving. Meanwhile, Melby-Lervåg and Hulme's meta-analysis of 23 working-memory training studies found near-zero far transfer to nonverbal reasoning or school achievement (d ≈ 0.00–0.09).",
          citationIds: ["carroll-1993", "mcgrew-2009", "melby-lervag-2013"],
        },
        {
          label: "Working memory caps out at ~4 chunks of unfamiliar material",
          detail:
            "Cowan's synthesis of memory experiments places core working-memory focus at roughly 4 chunks (4 ± 1) for novel items, matching Baddeley's multicomponent model. Sweller's Cognitive Load Theory shows repeatedly that eliminating extraneous screen clutter directly improves schema acquisition and transfer.",
          citationIds: ["cowan-2001", "baddeley-2000", "sweller-2011"],
        },
        {
          label: "Automaticity unlocks comprehension and multi-step math",
          detail:
            "LaBerge and Samuels's theory of automatic information processing and Logan's instance theory demonstrate that fluent low-level retrieval frees limited attention capacity for higher-order integration.",
          citationIds: ["laberge-1974", "logan-1988"],
        },
        {
          label: "Background knowledge outweighs generic reading-strategy drills",
          detail:
            "In Recht and Leslie's classic experiment, 'weak' readers with strong baseball knowledge recalled and summarized a baseball passage significantly better than 'strong' readers with low baseball knowledge. Scarborough's Reading Rope synthesizes why vocabulary, morphology, and world knowledge dominate reading comprehension from elementary school onward.",
          citationIds: ["recht-leslie-1988", "scarborough-2001"],
        },
        {
          label: "Optimal learning concentrates near an ~85% success / ~15% challenge edge",
          detail:
            "Building on Vygotsky's ZPD and Bjork's desirable difficulties, Wilson et al. showed mathematically and empirically across learning paradigms that training near an ~85% accuracy rate (~15% error rate) maximizes the rate of learning.",
          citationIds: ["vygotsky-1978", "bjork-1994", "wilson-2019"],
        },
      ],
    },
    tradeoffs: {
      pros: [
        "Gives parents and builders a single, testable engineering rule: guard the child's 3–5 item working-memory desk ruthlessly, build real interconnected knowledge, automate core tools, and stay near each child's real edge.",
        "Explains cleanly why calm, distraction-free one-on-one instruction outperforms cluttered gamified software even when the software looks more 'exciting'.",
        "Shows why curiosity-driven exposure (history, nature, music, stories, geography) directly boosts reading comprehension rather than stealing time from 'real academics'.",
      ],
      consAndLimits: [
        "A child's Zone of Proximal Development is not a single fixed number; it shifts hour by hour with sleep, hunger, confidence, and genuine interest.",
        "Over-indexing on 'automaticity' without understanding turns into mechanical rote drill that children hate and cannot transfer to new contexts.",
        "Over-indexing on 'facts' without real books, conversation, and physical experience produces brittle trivia rather than living understanding.",
        "No screen—however calm—replaces physical chapter books, handwriting on paper, kitchen-table experiments, or conversations with parents and peers.",
      ],
      competingBiases: [
        "Romantic discovery bias: assumes children learn best by figuring everything out from scratch and treats explicit knowledge or fluency practice as 'soul-crushing memorization'—ignoring working-memory limits.",
        "Rigid traditionalist bias: treats education as marching through worksheets on a fixed schedule and dismisses curiosity, wonder, and voluntary rabbit holes—ignoring how deeply interest powers long-term encoding.",
        "Commercial ed-tech bias: confuses engagement (time on screen, clicks, dopamine animations) with learning, even though extraneous excitement actively consumes working memory.",
      ],
    },
    designImpact: {
      verdict:
        "Quark Tutor treats working memory as sacred real estate and builds both curiosity-led breadth (the Wonder Wall) and cumulative automaticity (Subject Cartridges) inside each child's personal challenge edge.",
      changes: [
        {
          title: "Minimalist kid screens by rule (zero extraneous load)",
          detail:
            "While an Educational Cartridge is open, Quark shows only a single 'Back to wall' button at the top and the voice/answer bar below—no sidebars, no streak flames, no leaderboards, no pop-up confetti, and no outbound links.",
        },
        {
          title: "Breadth that feeds the Reading Rope (Wonder Wall)",
          detail:
            "Five single-word daily doors—Look, Wonder, Listen, World, and Story—systematically build background knowledge, vocabulary, and curiosity across art, science, music, geography, history, and literature with variable depth when a child pulls deeper.",
        },
        {
          title: "Concrete fluency engines for automaticity",
          detail:
            "Simulation-backed skill Cartridges like Boat (The Trading Boat) build fast, meaningful number sense and multiplication fluency without meaningless coin-reward hooks, freeing working memory for harder math later.",
        },
        {
          title: "Individual edge tracking and 'lower the doorstep, never mandate'",
          detail:
            "Instead of locking a child to an average classroom pace or locking favorite tiles as hostages, Quark tracks per-skill mastery and lowers the entry step when a child repeatedly skips a topic.",
        },
        {
          title: "Respecting the 80% / 20% off-screen contract",
          detail:
            "Because screens cannot carry deep paper reading, handwriting, or embodied hands-on discovery, Quark is explicitly designed to hand off to physical books, paper scratchwork, and parents at dinner.",
        },
      ],
    },
    citations: [
      {
        id: "carroll-1993",
        authors: "Carroll, J. B.",
        year: "1993",
        title: "Human Cognitive Abilities: A Survey of Factor-Analytic Studies",
        venue: "Cambridge University Press",
        effectOrFinding:
          "Landmark synthesis establishing the hierarchical three-stratum structure of human cognitive abilities, including Fluid (Gf) and Crystallized (Gc) intelligence.",
      },
      {
        id: "mcgrew-2009",
        authors: "McGrew, K. S.",
        year: "2009",
        title: "CHC theory and the human cognitive abilities project: Standing on the shoulders of the giants of psychometric intelligence research",
        venue: "Intelligence, 37(1), 1–10",
        effectOrFinding:
          "Integrates Cattell–Horn Gf–Gc theory with Carroll's three-stratum taxonomy into the modern CHC consensus model.",
      },
      {
        id: "melby-lervag-2013",
        authors: "Melby-Lervåg, M., & Hulme, C.",
        year: "2013",
        title: "Is working memory training effective? A meta-analytic review",
        venue: "Developmental Psychology, 49(2), 270–291",
        effectOrFinding:
          "Meta-analysis of 23 studies showing commercial working-memory training fails to transfer reliably to general reasoning, reading, or arithmetic (far-transfer d ≈ 0.00–0.09).",
      },
      {
        id: "cowan-2001",
        authors: "Cowan, N.",
        year: "2001",
        title: "The magical number 4 in short-term memory: A reconsideration of mental storage capacity",
        venue: "Behavioral and Brain Sciences, 24(1), 87–114",
        effectOrFinding:
          "Demonstrates that central working-memory capacity for novel, unchunked items is roughly 4 chunks (3–5 items).",
      },
      {
        id: "baddeley-2000",
        authors: "Baddeley, A.",
        year: "2000",
        title: "The episodic buffer: A new component of working memory?",
        venue: "Trends in Cognitive Sciences, 4(11), 417–423",
        effectOrFinding:
          "Formalizes the multicomponent working memory system linking verbal, visuospatial, and long-term memory integration.",
      },
      {
        id: "sweller-2011",
        authors: "Sweller, J., Ayres, P., & Kalyuga, S.",
        year: "2011",
        title: "Cognitive Load Theory",
        venue: "Springer",
        effectOrFinding:
          "Synthesizes decades of experiments showing that extraneous interface clutter impairs schema construction in working memory.",
      },
      {
        id: "laberge-1974",
        authors: "LaBerge, D., & Samuels, S. J.",
        year: "1974",
        title: "Toward a theory of automatic information processing in reading",
        venue: "Cognitive Psychology, 6(2), 293–323",
        effectOrFinding:
          "Shows that automating lower-level word decoding frees scarce conscious attention for reading comprehension.",
      },
      {
        id: "logan-1988",
        authors: "Logan, G. D.",
        year: "1988",
        title: "Toward an instance theory of automatization",
        venue: "Psychological Review, 95(4), 492–527",
        effectOrFinding:
          "Explains how practice shifts performance from slow step-by-step computation to direct single-step memory retrieval.",
      },
      {
        id: "recht-leslie-1988",
        authors: "Recht, D. R., & Leslie, L.",
        year: "1988",
        title: "Effect of prior knowledge on good and poor readers' memory of text",
        venue: "Journal of Educational Psychology, 80(1), 16–20",
        effectOrFinding:
          "Students classified as weak readers who knew baseball outperformed strong readers without baseball knowledge on a baseball text.",
      },
      {
        id: "scarborough-2001",
        authors: "Scarborough, H. S.",
        year: "2001",
        title: "Connecting early language and literacy to later reading (dis)abilities: Evidence, theory, and practice",
        venue: "Handbook of Early Literacy Research, Vol. 1, 97–110",
        effectOrFinding:
          "Introduces the Reading Rope model weaving word recognition with background knowledge, vocabulary, and language comprehension.",
      },
      {
        id: "vygotsky-1978",
        authors: "Vygotsky, L. S.",
        year: "1978",
        title: "Mind in Society: The Development of Higher Psychological Processes",
        venue: "Harvard University Press",
        effectOrFinding:
          "Defines the Zone of Proximal Development (ZPD) as the active band between independent mastery and guided reach.",
      },
      {
        id: "bjork-1994",
        authors: "Bjork, R. A.",
        year: "1994",
        title: "Memory and metamemory considerations in the training of human beings",
        venue: "Metacognition: Knowing about Knowing, MIT Press, 185–205",
        effectOrFinding:
          "Shows that 'desirable difficulties' (effortful retrieval, spacing, interleaving) feel slower during practice yet produce much stronger long-term retention.",
      },
      {
        id: "wilson-2019",
        authors: "Wilson, R. C., Shenhav, A., Straccia, M., & Cohen, J. D.",
        year: "2019",
        title: "The Eighty Five Percent Rule for optimal learning",
        venue: "Nature Communications, 10, 4646",
        effectOrFinding:
          "Demonstrates that training near an ~85% success / ~15% error rate optimizes the rate of learning across multiple model classes.",
      },
    ],
  },
  {
    slug: "demonstrate-hint-test",
    number: 2,
    title:
      '"Hint, Don\'t Tell" Examined: When to Demonstrate First, When to Hint, and When to Test Cold',
    shortTitle: "When to Demonstrate First, When to Hint, and When to Test Cold",
    dateAudited: "7 December 2026",
    statusLabel: "Refines Founding Rule #3",
    summary:
      "A direct audit of Quark Tutor's own Founding Rule #3 ('Hints, never answers'). Peer-reviewed cognitive science shows forcing novices to guess on brand-new material backfires: explicit demonstration must come first, Socratic hints govern guided practice, and zero-hint delayed checks verify real mastery.",
    verdictOneLine:
      '"Hint, don\'t tell" is wrong on brand-new skills (demonstrate first), right during guided practice (prevent the AI crutch), and insufficient for mastery (test cold after a delay).',
    claim: {
      question:
        "Quark's original Founding Rule #3 says 'Hints, never answers — the child guesses first.' Does cognitive science actually support using 'hint, don't tell' everywhere?",
      context: [
        "Early in Quark's design, we adopted 'Hints, never answers' as a core safeguard against the biggest hazard of modern AI homework tools: handing a child the answer so the child never thinks.",
        "That instinct was right for practice—and completely essential on curiosity cards where a child can reason from what they already see. Yet as we looked more closely at teaching brand-new, cumulative subjects like fractions, grammar, or multi-step algebra, Brandon raised an honest challenge: isn't demonstrating first sometimes the right teaching method before asking questions?",
        "This audit tests our own founding rule directly against peer-reviewed evidence—and documents where the rule had to be refined instead of defended as dogma.",
      ],
    },
    mechanism: {
      intro:
        "Why does one universal rule fail across every phase of learning? Because the brain's needs change dramatically between minute one of seeing a new concept and week three of mastering it:",
      pillars: [
        {
          name: "1. Biologically Primary vs. Biologically Secondary Knowledge (Geary)",
          summary: "Children discover spoken language naturally; nobody discovers long division by guessing.",
          detail:
            "Evolutionary educational psychologist David Geary distinguishes biologically primary skills (speaking a native language, recognizing faces, basic curiosity—which humans evolved to pick up organically) from biologically secondary skills (reading, place-value arithmetic, fractions, algebra, formal writing—cultural inventions only a few thousand years old). Asking a novice to 'guess' an unfamiliar biologically secondary procedure forces blind trial-and-error across an empty working-memory desk.",
        },
        {
          name: "2. The Worked-Example Effect & Expertise Reversal (Sweller; Kalyuga)",
          summary: "Show novices a clean example first; fade the scaffolding as soon as they know the pattern.",
          detail:
            "When a child has no schema yet for a new skill, studying a clear worked example lets them focus all 3–5 working-memory slots on the relationship between steps instead of flailing for a rule they have never seen. Crucially, the exact opposite becomes true once the child builds familiarity: keeping heavy guidance around slows down competent learners (the Expertise Reversal Effect). Good teaching demonstrates first, fades into hints, and then gets out of the way.",
        },
        {
          name: "3. Matching Instruction to Knowledge Type (The KLI Framework)",
          summary: "Facts, procedures, and big concepts do not learn the same way.",
          detail:
            "Koedinger, Corbett, and Perfetti's Knowledge–Learning–Instruction (KLI) framework shows that different learning goals require different teaching moves: simple associations need spaced retrieval, procedural skills benefit from worked examples followed by stepped practice, and deep conceptual principles benefit from comparison, self-explanation, and Socratic questioning.",
        },
        {
          name: "4. The AI Crutch vs. Effortful Unassisted Retrieval",
          summary: "Unguarded answers create the illusion of competence; hints are training wheels that must come off.",
          detail:
            "When a generic chatbot writes out answers during practice, the student breezes through every problem while bypassing the retrieval struggle that wires long-term memory. When the chatbot disappears on an exam, performance collapses. Yet hints are also a form of support: a child who only gets problems right after two hints has not yet proven independent mastery. Only a cold, zero-hint check—especially after days or weeks—proves the knowledge actually stuck.",
        },
      ],
    },
    evidence: {
      intro:
        "Across randomized controlled trials and multi-decade meta-analyses, the evidence draws a clear three-part boundary:",
      findings: [
        {
          label: "Novices learn faster and transfer better from worked examples than unguided guessing",
          detail:
            "Sweller and Cooper (1985) and Kirschner, Sweller, and Clark (2006) document one of the most replicated effects in instructional psychology: on novel biologically secondary skills (Geary 2008), learners shown explicit worked examples before solving problems make fewer errors, learn faster, and solve transfer problems better than learners forced to discover the procedure through unguided guessing.",
          citationIds: ["geary-2008", "sweller-cooper-1985", "kirschner-2006"],
        },
        {
          label: "Scaffolding must fade as expertise grows (Expertise Reversal & KLI)",
          detail:
            "Kalyuga et al. (2003) demonstrate that explicit step-by-step explanations help novices strongly but become redundant—and eventually counterproductive—for learners who already hold the schema. Koedinger, Corbett, and Perfetti's (2012) KLI framework systematizes matching worked examples, guided practice, and sense-making prompts to the exact knowledge component.",
          citationIds: ["kalyuga-2003", "koedinger-2012"],
        },
        {
          label: "Unguarded AI harms unassisted exam scores (-17%), while hinted AI eliminates the crutch",
          detail:
            "In a 2025 PNAS randomized controlled trial of nearly 1,000 high school math students, Bastani et al. found that students using an unguarded GPT tutor scored +48% higher during practice—but scored 17% worse than students with no AI at all on a subsequent unassisted exam. Students using a safeguarded tutor restricted to giving hints scored +127% higher in practice and avoided the -17% exam drop, matching controls (while confirming hints alone still must hand off to unassisted practice to lift exam scores above baseline).",
          citationIds: ["bastani-2025"],
        },
        {
          label: "Step-level tutoring nearly matches human 1-on-1 tutoring (d = 0.76 vs. 0.79)",
          detail:
            "VanLehn's (2011) landmark meta-analysis compared tutoring granularities against classroom instruction: human 1-on-1 tutoring averaged d = 0.79, step-based intelligent tutoring systems achieved d = 0.76, and answer-only systems lagged at d = 0.31—showing that step-by-step guidance during practice is the active ingredient.",
          citationIds: ["vanlehn-2011"],
        },
        {
          label: "Cold retrieval and spacing are the top two drivers of durable mastery",
          detail:
            "Dunlosky et al. (2013) evaluated ten widely used study techniques and rated only two as High Utility across ages and domains: practice testing (unassisted retrieval from memory) and distributed practice (spacing reviews over time).",
          citationIds: ["dunlosky-2013"],
        },
        {
          label: "Never grade your own homework: external standardized tests tell the truth",
          detail:
            "Kulik and Fletcher's (2016) meta-analysis of 50 intelligent tutoring evaluations found that systems looked dramatically stronger on researcher- or system-made local tests (median d ≈ 0.73) than on independent external standardized exams (d ≈ 0.13–0.37). Real proof of learning requires independent outside yardsticks.",
          citationIds: ["kulik-fletcher-2016"],
        },
      ],
    },
    tradeoffs: {
      pros: [
        "Resolves the false fight between 'explicit teaching' and 'Socratic hinting': each has its exact job at a different moment in learning.",
        "Protects children from both failure modes—the frustration of blind guessing on brand-new rules, and the false confidence of an AI answer crutch.",
        "Forces intellectual honesty by separating warm-up practice from cold, zero-hint delayed checks and outside standardized exams.",
      ],
      consAndLimits: [
        "Worked examples can turn into passive watching if they run too long or aren't immediately followed by a small active check or self-explanation.",
        "Timing the fade from demonstration to hints to cold recall is genuinely difficult; fading too slowly bores a ready child, while fading too fast causes overload.",
        "Cold zero-hint checks can feel stressful if a platform attaches shame, timers, or punitive grades to missed items instead of treating a miss as calm diagnostic data.",
        "The Bastani et al. (2025) safeguarded tutor eliminated the -17% harm but did not yet beat no-AI controls on the final exam on its own—reminding us that software hints are not magic without unassisted retrieval and real off-screen problem solving.",
      ],
      competingBiases: [
        "Pure inquiry / Socratic dogma: treats directly showing a child how a new method works as a failure of teaching, stranding novices in working-memory overload.",
        "Pure lecture / answer-giving habit: treats showing an explanation as sufficient for learning, ignoring how quickly passive explanations vanish without effortful retrieval.",
        "Ed-tech feel-good bias: keeps hints generous and tests internally designed so dashboards stay bright green—hiding weak transfer on real external exams.",
      ],
    },
    designImpact: {
      verdict:
        "Audit 2 directly refines how Quark applies Founding Rule #3: 'Hints, never answers' stays sacred during guided practice and Wonder Wall inquiry, while rigorous Subject Cartridges adopt an explicit three-phase loop—Demonstrate First, Hint During Practice, and Test Cold After a Delay.",
      changes: [
        {
          title: "Phase 1 — Introduce (Demonstrate First on New Secondary Skills)",
          detail:
            "When a rigorous Subject Cartridge introduces a brand-new biologically secondary rule (such as equivalent fractions, long division, or sentence structure), it opens with a brief, clear worked example (mode = 'teach') rather than forcing blind guesses.",
        },
        {
          title: "Phase 2 — Guided Practice (Hint, Don't Tell — Fading Over Time)",
          detail:
            "Once the idea has been shown, the child tries first (mode = 'practice'). Step-level Socratic hints prevent the AI crutch, Speech-to-Text never receives answer-key biasing, scaffolding fades as accuracy rises, and the final rung still hands off to a parent.",
        },
        {
          title: "Phase 3 — Mastery Verification (Cold Zero-Hint Checks + Delayed Recall)",
          detail:
            "A skill is never marked mastered while hints are still on. Rigorous Subject Cartridges run separate unassisted checks (mode = 'check', hints_used = 0) spaced days and weeks later through the Kernel's review_queue.",
        },
        {
          title: "Wonder Wall stays pure exploration (zero tests)",
          detail:
            "The Wonder Wall (Look, Wonder, Listen, World, Story) remains a low-stakes curiosity table where kids observe, predict, and wonder with no pass/fail tests or grades—distinct from rigorous Subject Cartridges chosen on the family's Omakase dial.",
        },
        {
          title: "Independent external benchmarks over self-grading",
          detail:
            "Following Kulik & Fletcher (2016), Quark will never claim homeschool mastery from internal scores alone; our roadmap pairs Subject Cartridges with unhinted benchmark checks aligned over time to real outside standardized exams (e.g., Iowa/SAT-10/MAP norms, public NAEP/TIMSS items, and later CLEP/AP).",
        },
      ],
    },
    citations: [
      {
        id: "geary-2008",
        authors: "Geary, D. C.",
        year: "2008",
        title: "An evolutionarily informed education science",
        venue: "Educational Psychologist, 43(4), 179–195",
        effectOrFinding:
          "Distinguishes biologically primary abilities (acquired naturally) from biologically secondary academic domains (reading, math, writing) that require explicit instruction and deliberate practice.",
      },
      {
        id: "sweller-cooper-1985",
        authors: "Sweller, J., & Cooper, G. A.",
        year: "1985",
        title: "The use of worked examples as a substitute for problem solving in learning algebra",
        venue: "Cognition and Instruction, 2(1), 59–89",
        effectOrFinding:
          "Establishes the Worked-Example Effect: novices studying worked examples learn faster and solve subsequent algebra problems more accurately than novices solving problems from scratch.",
      },
      {
        id: "kirschner-2006",
        authors: "Kirschner, P. A., Sweller, J., & Clark, R. E.",
        year: "2006",
        title: "Why minimal guidance during instruction does not work: An analysis of the failure of constructivist, discovery, problem-based, experiential, and inquiry-based teaching",
        venue: "Educational Psychologist, 41(2), 75–86",
        effectOrFinding:
          "Reviews controlled studies showing minimally guided discovery overloads novice working memory and underperforms explicit initial guidance.",
      },
      {
        id: "kalyuga-2003",
        authors: "Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J.",
        year: "2003",
        title: "The expertise reversal effect",
        venue: "Educational Psychologist, 38(1), 23–31",
        effectOrFinding:
          "Demonstrates that explicit guidance helping novices becomes redundant and eventually harms more knowledgeable learners—proving scaffolding must fade.",
      },
      {
        id: "koedinger-2012",
        authors: "Koedinger, K. R., Corbett, A. T., & Perfetti, C.",
        year: "2012",
        title: "The Knowledge-Learning-Instruction Framework: Bridging the science-practice chasm to enhance robust student learning",
        venue: "Cognitive Science, 36(5), 757–798",
        effectOrFinding:
          "Maps distinct knowledge components (facts, procedures, principles) to distinct instructional events rather than one-size-fits-all prompting.",
      },
      {
        id: "bastani-2025",
        authors: "Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R.",
        year: "2025",
        title: "Generative AI without guardrails can harm learning: Evidence from high school mathematics",
        venue: "Proceedings of the National Academy of Sciences (PNAS), 122(26)",
        effectOrFinding:
          "RCT (~1,000 students): unguarded AI boosted practice +48% but cut subsequent unassisted exam scores by -17%; safeguarded hint-giving AI boosted practice +127% and prevented the -17% exam drop.",
      },
      {
        id: "vanlehn-2011",
        authors: "VanLehn, K.",
        year: "2011",
        title: "The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems",
        venue: "Educational Psychologist, 46(4), 197–221",
        effectOrFinding:
          "Meta-analysis comparing tutoring formats against classroom instruction: human 1-on-1 tutoring d = 0.79, step-based ITS d = 0.76, answer-based systems d = 0.31.",
      },
      {
        id: "dunlosky-2013",
        authors: "Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T.",
        year: "2013",
        title: "Improving students' learning with effective learning techniques: Promising directions from cognitive and educational psychology",
        venue: "Psychological Science in the Public Interest, 14(1), 4–58",
        effectOrFinding:
          "Rates unassisted practice testing (retrieval practice) and distributed practice (spacing) as the only two High Utility learning strategies.",
      },
      {
        id: "kulik-fletcher-2016",
        authors: "Kulik, J. A., & Fletcher, J. D.",
        year: "2016",
        title: "Effectiveness of intelligent tutoring systems: A meta-analytic review",
        venue: "Review of Educational Research, 86(1), 42–78",
        effectOrFinding:
          "Meta-analysis of 50 ITS evaluations showing much larger median gains on locally constructed tests (d ≈ 0.73) than on independent standardized tests (d ≈ 0.13–0.37).",
      },
    ],
  },
];

export const OPEN_QUESTIONS_QUEUE: readonly OpenResearchQuestion[] = [
  {
    id: "game-mechanics-vs-hooks",
    title: "Game mechanics that teach vs. entertainment hooks",
    claimUnderReview:
      "When does a simulation mechanic (like Trading Boat's cargo math) deepen genuine mathematical intuition, versus when do points, streaks, and avatars trigger the overjustification effect and crowd out intrinsic curiosity?",
    whyItMatters:
      "Draws a verifiable review line for community-contributed Cartridges so Quark keeps joyful concrete simulations while rejecting addictive dark patterns.",
  },
  {
    id: "oral-reading-vs-screen-reading",
    title: "Oral reading fluency, synchronized read-along & silent screen reading",
    claimUnderReview:
      "When does synchronized read-along audio help developing readers build vocabulary and prosody, and where do meta-analyses show physical paper books beat screens for sustained comprehension?",
    whyItMatters:
      "Guides where Quark should read aloud, where it should step back so a child decodes independently, and how to anchor the off-screen 20% in real chapter books.",
  },
  {
    id: "external-standardized-benchmarks",
    title: "External standardized benchmarks for honest homeschool verification",
    claimUnderReview:
      "How can an open-source curriculum verify genuine grade-level readiness against independent normed exams (Iowa/SAT-10/MAP, public NAEP/TIMSS banks, later CLEP/AP) without degenerating into hollow test-prep tricks?",
    whyItMatters:
      "Keeps the Full Omakase homeschool spine accountable to outside reality instead of self-flattering internal badges.",
  },
  {
    id: "handwriting-and-offscreen-20",
    title: "Handwriting, paper scratchwork & the non-negotiable off-screen 20%",
    claimUnderReview:
      "What does cognitive and motor-learning research show about writing by hand, working math on paper, physical science labs, and face-to-face discussion that screens consistently underdeliver?",
    whyItMatters:
      "Turns the '20% off-screen' contract from a slogan into concrete, practical routines parents can actually run at the kitchen table.",
  },
];

export function getAuditBySlug(slug: string): ResearchAudit | undefined {
  return RESEARCH_AUDITS.find((audit) => audit.slug === slug);
}
