import type { CoreDesignPrinciple, OpenResearchQuestion, ResearchConcept } from "./types";

/**
 * Core design principles displayed at the top of `/research`.
 * Until better evidence proves otherwise, these eight principles summarize
 * how Quark Tutor believes children learn effectively and what the community builds around.
 */
export const CORE_DESIGN_PRINCIPLES: readonly CoreDesignPrinciple[] = [
  {
    number: 1,
    title: "Minimalist kid screens",
    summary:
      "Inside an open Cartridge, show only a single Back to wall button and the voice/answer bar—no sidebars, streaks, badges, or visual noise competing for a child's 3–5 item working-memory desk.",
    conceptSlugs: ["working-memory-cognitive-load"],
  },
  {
    number: 2,
    title: "Breadth that feeds the Reading Rope",
    summary:
      "Use the daily Wonder Wall (Look · Wonder · Listen · World · Story) to build wide, interconnected world knowledge, vocabulary, and morphology across science, history, art, music, and literature.",
    conceptSlugs: ["crystallized-intelligence", "reading-rope-background-knowledge"],
  },
  {
    number: 3,
    title: "Concrete fluency engines",
    summary:
      "Build automaticity in foundational tools (like multiplication in Trading Boat and early decoding) through concrete, meaningful mechanics so basic recall stops crowding out deeper thinking.",
    conceptSlugs: ["automaticity", "working-memory-cognitive-load"],
  },
  {
    number: 4,
    title: "Individual edge tracking",
    summary:
      "Adapt to each child's productive challenge band (~80–85% success) instead of one-pace classroom locks, and lower the doorstep rather than mandating when a child repeatedly skips a tile.",
    conceptSlugs: ["zone-of-proximal-development"],
  },
  {
    number: 5,
    title: "Demonstrate first on brand-new secondary skills",
    summary:
      "When introducing unfamiliar academic procedures (like equivalent fractions, long division, or syntax), show a clear worked example before asking questions instead of forcing blind guessing.",
    conceptSlugs: ["worked-examples-secondary-knowledge"],
  },
  {
    number: 6,
    title: "Hint, don't tell during practice",
    summary:
      "Once a skill has been shown, require the child to try first and give fading step-level hints rather than answers—with zero answer-key biasing in Speech-to-Text and a handoff to a person at the final rung.",
    conceptSlugs: ["guarded-practice-vs-ai-crutches", "worked-examples-secondary-knowledge"],
  },
  {
    number: 7,
    title: "Test cold after a delay against outside benchmarks",
    summary:
      "Never mark mastery while hints are still on: rigorous Subject Cartridges verify retention with separate zero-hint checks days and weeks later, audited over time against independent standardized exams.",
    conceptSlugs: ["spaced-retrieval-external-benchmarks"],
  },
  {
    number: 8,
    title: "Respect the 80% / 20% off-screen split",
    summary:
      "Aim digital tutoring at the ~80% of academic instruction software can carry well, and leave the non-negotiable 20% to handwriting on paper, real physical chapter books, hands-on projects, and human conversation.",
    conceptSlugs: ["reading-rope-background-knowledge", "spaced-retrieval-external-benchmarks"],
  },
];

/**
 * Individual conclusions-first research concepts backing `/research` and `/research/[slug]`.
 * Adding Concept #9+ requires appending one typed entry here (and mirroring it in
 * `docs/06-research-foundation.md`). Routes, index entries, static generation, and
 * structural Vitest checks pick it up automatically.
 */
export const RESEARCH_CONCEPTS: readonly ResearchConcept[] = [
  {
    slug: "working-memory-cognitive-load",
    title: "Working Memory & Cognitive Load",
    dateUpdated: "7 December 2026",
    conclusion:
      "Conscious working memory holds only about 3 to 5 unfamiliar items at once; every flashing badge, sidebar, or split-attention menu consumes slots that belong to the idea being learned.",
    whyItMattersToQuark:
      "Governs Principle 1 (Minimalist kid screens): while an Educational Cartridge is open, Quark enforces a single Back to wall button above and the voice/answer bar below—zero streaks, leaderboards, popups, or decorative chrome.",
    principleNumbers: [1, 3],
    mechanism:
      "Human cognitive architecture pairs a tiny, fragile conscious workbench (Working Memory) with a vast, durable library (Long-Term Memory). Learning means binding new pieces into organized schemas in long-term memory so an entire idea later occupies just one slot on the workbench. Extraneous visual noise competes directly against that binding process.",
    keyFindings: [
      {
        label: "Central capacity caps near 4 chunks (4 ± 1) for novel items",
        detail:
          "Cowan's synthesis across memory paradigms places pure conscious focus at roughly 4 unfamiliar chunks, aligning with Baddeley's multicomponent working-memory architecture.",
        citationIds: ["cowan-2001", "baddeley-2000"],
      },
      {
        label: "Cutting extraneous interface load improves schema acquisition and transfer",
        detail:
          "Decades of Cognitive Load Theory experiments synthesized by Sweller, Ayres, and Kalyuga demonstrate that removing split-attention clutter and redundant animations measurably speeds schema formation.",
        citationIds: ["sweller-2011"],
      },
    ],
    caveatsAndLimits: [
      "Eliminating clutter does not mean stripping away clear diagrams or meaningful illustrations; relevant visuals that explain the concept reduce load rather than adding it.",
      "Cognitive load depends on prior knowledge: a screen that feels calm and simple to a fifth grader can still overload a first grader if too many unfamiliar steps appear together.",
    ],
    citations: [
      {
        id: "cowan-2001",
        authors: "Cowan, N.",
        year: "2001",
        title: "The magical number 4 in short-term memory: A reconsideration of mental storage capacity",
        venue: "Behavioral and Brain Sciences, 24(1), 87–114",
        url: "https://doi.org/10.1017/s0140525x01003922",
        linkLabel: "DOI",
        finding: "Establishes core working-memory focus at roughly 4 unfamiliar chunks (3–5 items).",
      },
      {
        id: "baddeley-2000",
        authors: "Baddeley, A. D.",
        year: "2000",
        title: "The episodic buffer: A new component of working memory?",
        venue: "Trends in Cognitive Sciences, 4(11), 417–423",
        url: "https://doi.org/10.1016/S1364-6613(00)01538-2",
        linkLabel: "DOI",
        finding: "Models how verbal, visuospatial, and long-term memory streams integrate inside limited working memory.",
      },
      {
        id: "sweller-2011",
        authors: "Sweller, J., Ayres, P., & Kalyuga, S.",
        year: "2011",
        title: "Cognitive Load Theory",
        venue: "Springer",
        url: "https://doi.org/10.1007/978-1-4419-8126-4",
        linkLabel: "DOI",
        finding: "Synthesizes controlled experiments showing extraneous load impairs learning and transfer.",
      },
    ],
  },
  {
    slug: "crystallized-intelligence",
    title: "Crystallized Intelligence",
    dateUpdated: "7 December 2026",
    conclusion:
      "Abstract 'brain-training' puzzles barely move raw fluid intelligence, whereas building a wide, organized web of real-world knowledge (Crystallized Intelligence) reliably multiplies what a child can understand and reason through.",
    whyItMattersToQuark:
      "Governs Principle 2 (Breadth that feeds the Reading Rope): Quark invests daily time in real art, science, music, geography, history, and literature via the Wonder Wall instead of abstract puzzle-game filler.",
    principleNumbers: [2],
    mechanism:
      "Cattell–Horn–Carroll (CHC) theory distinguishes Fluid Intelligence (Gf — solving novel patterns on the spot) from Crystallized Intelligence (Gc — organized facts, vocabulary, mental models, and procedures stored in long-term memory). Rich domain schemas allow a child to recognize patterns rapidly and reason through far harder problems without overflowing working memory.",
    keyFindings: [
      {
        label: "Working-memory 'brain training' shows near-zero far transfer (d ≈ 0.00–0.09)",
        detail:
          "Melby-Lervåg and Hulme's meta-analysis of 23 controlled studies found that commercial working-memory training improves performance on the trained puzzle itself but fails to generalize to nonverbal reasoning, reading comprehension, or arithmetic.",
        citationIds: ["melby-lervag-2013"],
      },
      {
        label: "Domain knowledge (Gc) is a core, trainable pillar of human cognitive capability",
        detail:
          "Carroll's factor-analytic synthesis and McGrew's CHC consensus framework establish Crystallized Intelligence as a central determinant of real-world academic comprehension and complex reasoning.",
        citationIds: ["carroll-1993", "mcgrew-2009"],
      },
    ],
    caveatsAndLimits: [
      "Isolated trivia memorization is not crystallized intelligence; knowledge only multiplies reasoning when ideas are connected across stories, causes, and examples.",
      "Curiosity matters: children encode and link facts far more durably when allowed to pull deeper on topics that genuinely catch their attention.",
    ],
    citations: [
      {
        id: "melby-lervag-2013",
        authors: "Melby-Lervåg, M., & Hulme, C.",
        year: "2013",
        title: "Is working memory training effective? A meta-analytic review",
        venue: "Developmental Psychology, 49(2), 270–291",
        url: "https://doi.org/10.1037/a0028228",
        linkLabel: "DOI",
        finding: "Meta-analysis of 23 studies showing near-zero far transfer from brain-training drills to reasoning or school achievement.",
      },
      {
        id: "carroll-1993",
        authors: "Carroll, J. B.",
        year: "1993",
        title: "Human Cognitive Abilities: A Survey of Factor-Analytic Studies",
        venue: "Cambridge University Press",
        url: "https://doi.org/10.1017/CBO9780511571312",
        linkLabel: "DOI",
        finding: "Establishes the hierarchical structure of Fluid (Gf) and Crystallized (Gc) cognitive abilities.",
      },
      {
        id: "mcgrew-2009",
        authors: "McGrew, K. S.",
        year: "2009",
        title: "CHC theory and the human cognitive abilities project: Standing on the shoulders of the giants of psychometric intelligence research",
        venue: "Intelligence, 37(1), 1–10",
        url: "https://doi.org/10.1016/j.intell.2008.08.004",
        linkLabel: "DOI",
        finding: "Synthesizes Cattell–Horn Gf–Gc theory with Carroll's three-stratum taxonomy into the modern CHC consensus.",
      },
    ],
  },
  {
    slug: "automaticity",
    title: "Automaticity",
    dateUpdated: "7 December 2026",
    conclusion:
      "Fast, effortless recall of foundational skills (word decoding, core arithmetic facts) frees limited working memory so a child can focus on meaning, strategy, and multi-step reasoning.",
    whyItMattersToQuark:
      "Governs Principle 3 (Concrete fluency engines): Quark builds concrete, rule-verified fluency Cartridges like Boat (The Trading Boat) for multiplication rather than skipping fluency or disguising it behind meaningless coin rewards.",
    principleNumbers: [3],
    mechanism:
      "When a child still has to sound out every second word or skip-count 7 × 8 on their fingers, those low-level mechanics occupy almost the entire 3–5 item working-memory desk. Repeated, meaningful retrieval shifts those operations from slow multi-step calculation to direct single-step memory lookup, releasing attention for comprehension and problem solving.",
    keyFindings: [
      {
        label: "Automatic decoding frees conscious attention for reading comprehension",
        detail:
          "LaBerge and Samuels's foundational model showed that readers cannot attend fully to meaning while effortful word recognition still saturates limited attentional capacity.",
        citationIds: ["laberge-1974"],
      },
      {
        label: "Practice shifts performance from slow algorithm to single-step retrieval",
        detail:
          "Logan's instance theory of automatization explains how spaced, varied encounters build direct memory traces that execute rapidly with minimal working-memory cost.",
        citationIds: ["logan-1988"],
      },
    ],
    caveatsAndLimits: [
      "Speed drill without conceptual understanding creates brittle memorization that collapses when numbers or wording change slightly.",
      "Timed high-pressure flashcards can trigger math anxiety; concrete simulations and calm spaced retrieval build fluency without panic.",
    ],
    citations: [
      {
        id: "laberge-1974",
        authors: "LaBerge, D., & Samuels, S. J.",
        year: "1974",
        title: "Toward a theory of automatic information processing in reading",
        venue: "Cognitive Psychology, 6(2), 293–323",
        url: "https://doi.org/10.1016/0010-0285(74)90015-2",
        linkLabel: "DOI",
        finding: "Demonstrates how automating lower-level decoding frees finite attention for comprehension.",
      },
      {
        id: "logan-1988",
        authors: "Logan, G. D.",
        year: "1988",
        title: "Toward an instance theory of automatization",
        venue: "Psychological Review, 95(4), 492–527",
        url: "https://doi.org/10.1037/0033-295X.95.4.492",
        linkLabel: "DOI",
        finding: "Explains the transition from slow step-by-step computation to rapid direct memory retrieval.",
      },
    ],
  },
  {
    slug: "reading-rope-background-knowledge",
    title: "Reading Rope & Background Knowledge",
    dateUpdated: "7 December 2026",
    conclusion:
      "Once early phonics locks in, reading comprehension depends far more on background knowledge, vocabulary, and morphology than on generic 'find the main idea' worksheets—and deep reading still belongs heavily on physical paper.",
    whyItMattersToQuark:
      "Governs Principles 2 and 8: the Wonder Wall systematically grows world knowledge and vocabulary across five daily lenses, while Quark's 80% / 20% contract reserves sustained chapter-book reading for real paper books off-screen.",
    principleNumbers: [2, 8],
    mechanism:
      "Scarborough's Reading Rope weaves two distinct bundles into skilled reading: Word Recognition (phonemic awareness, decoding, sight familiarity) and Language Comprehension (background knowledge, vocabulary, syntax, verbal reasoning). Every paragraph leaves most context unstated; a reader fills those gaps from what they already know about the world.",
    keyFindings: [
      {
        label: "Prior knowledge can outweigh generic reading-skill scores on real passages",
        detail:
          "In Recht and Leslie's classic experiment, students classified as weak readers who understood baseball recalled and summarized a baseball passage significantly better than strong readers who lacked baseball knowledge.",
        citationIds: ["recht-leslie-1988"],
      },
      {
        label: "Comprehension requires braiding decoding with cumulative knowledge and vocabulary",
        detail:
          "Scarborough's Reading Rope synthesizes longitudinal literacy research showing that early decoding alone is necessary but insufficient without sustained vocabulary and world-knowledge growth across grades 2–6.",
        citationIds: ["scarborough-2001"],
      },
    ],
    caveatsAndLimits: [
      "Background knowledge does not replace explicit phonics and decoding instruction for beginning readers; both strands of the rope are required.",
      "Short screen passages build vocabulary and curiosity well, but cannot substitute for long-form physical chapter books in the family's off-screen 20%.",
    ],
    citations: [
      {
        id: "recht-leslie-1988",
        authors: "Recht, D. R., & Leslie, L.",
        year: "1988",
        title: "Effect of prior knowledge on good and poor readers' memory of text",
        venue: "Journal of Educational Psychology, 80(1), 16–20",
        url: "https://doi.org/10.1037/0022-0663.80.1.16",
        linkLabel: "DOI",
        finding: "Weak readers with high topic knowledge outperformed strong readers with low topic knowledge on comprehension and recall.",
      },
      {
        id: "scarborough-2001",
        authors: "Scarborough, H. S.",
        year: "2001",
        title: "Connecting early language and literacy to later reading (dis)abilities: Evidence, theory, and practice",
        venue: "Handbook of Early Literacy Research, Vol. 1, 97–110",
        url: "https://scholar.google.com/scholar?q=Scarborough+2001+Connecting+early+language+and+literacy+Reading+Rope",
        linkLabel: "Google Scholar",
        finding: "Introduces the Reading Rope weaving word recognition tightly with background knowledge and language comprehension.",
      },
    ],
  },
  {
    slug: "zone-of-proximal-development",
    title: "Zone of Proximal Development",
    dateUpdated: "7 December 2026",
    conclusion:
      "Children learn fastest right at the active edge of what they can almost do independently (roughly an ~80–85% success band)—not coasting on mastered work and not drowning in one-pace classroom confusion.",
    whyItMattersToQuark:
      "Governs Principle 4 (Individual edge tracking): Quark tracks mastery skill-by-skill per child, supports variable interest-led depth on the Wonder Wall, and handles repeated avoidance by lowering the doorstep instead of locking favorite tiles.",
    principleNumbers: [4],
    mechanism:
      "Vygotsky defined the Zone of Proximal Development (ZPD) as the gap between independent competence and guided reach. Too easy produces boredom and zero schema update; too hard triggers working-memory collapse and avoidance. Operationalizing that edge with adaptive skill tracking and desirable difficulties keeps effort productive.",
    keyFindings: [
      {
        label: "Learning rate peaks near an ~85% accuracy / ~15% error sweet spot",
        detail:
          "Wilson et al. (2019) proved mathematically and empirically across learning paradigms that training near ~85% success (~15.87% error rate) maximizes the rate of learning.",
        citationIds: ["wilson-2019"],
      },
      {
        label: "Productive challenge ('desirable difficulties') outperforms effortless review",
        detail:
          "Building on Vygotsky's ZPD, Bjork's research on desirable difficulties shows that effortful retrieval and spacing feel harder in the moment yet yield much stronger long-term retention than easy re-exposure.",
        citationIds: ["vygotsky-1978", "bjork-1994"],
      },
    ],
    caveatsAndLimits: [
      "A child's real ZPD fluctuates day by day with sleep, fatigue, mood, and curiosity—no fixed percentage should override human judgment.",
      "Forcing a reluctant child through an avoided tile by locking favorite tiles creates resentment; lowering the entry rung and alerting parents works better.",
    ],
    citations: [
      {
        id: "wilson-2019",
        authors: "Wilson, R. C., Shenhav, A., Straccia, M., & Cohen, J. D.",
        year: "2019",
        title: "The Eighty Five Percent Rule for optimal learning",
        venue: "Nature Communications, 10, 4646",
        url: "https://doi.org/10.1038/s41467-019-12552-4",
        linkLabel: "DOI",
        finding: "Derives an optimal ~85% accuracy / ~15.87% error band for maximizing learning rate.",
      },
      {
        id: "vygotsky-1978",
        authors: "Vygotsky, L. S.",
        year: "1978",
        title: "Mind in Society: The Development of Higher Psychological Processes",
        venue: "Harvard University Press",
        url: "https://scholar.google.com/scholar?q=Vygotsky+1978+Mind+in+Society+Zone+of+Proximal+Development",
        linkLabel: "Google Scholar",
        finding: "Defines the Zone of Proximal Development between independent mastery and guided reach.",
      },
      {
        id: "bjork-1994",
        authors: "Bjork, R. A.",
        year: "1994",
        title: "Memory and metamemory considerations in the training of human beings",
        venue: "Metacognition: Knowing about Knowing, MIT Press, 185–205",
        url: "https://scholar.google.com/scholar?q=Bjork+1994+desirable+difficulties+Memory+and+metamemory",
        linkLabel: "Google Scholar",
        finding: "Shows why desirable difficulties slow short-term fluency while markedly improving durable long-term recall.",
      },
    ],
  },
  {
    slug: "worked-examples-secondary-knowledge",
    title: "Worked Examples & Secondary Knowledge",
    dateUpdated: "7 December 2026",
    statusNote: "Refines Founding Rule #3",
    conclusion:
      "'Hint, don't tell' is wrong on brand-new academic procedures: children do not discover fractions or algebra by blind guessing, so explicit worked demonstration must come first—and then fade as skill grows.",
    whyItMattersToQuark:
      "Governs Principles 5 and 6 and directly refines Quark's original Rule #3: rigorous Subject Cartridges open new biologically secondary skills with a brief, clear worked example (mode = 'teach') before fading into hinted practice (mode = 'practice').",
    principleNumbers: [5, 6],
    mechanism:
      "Geary separates biologically primary abilities (speaking a native tongue, social curiosity—evolved to develop organically) from biologically secondary skills (reading, place-value arithmetic, fractions, algebra, formal writing—recent cultural inventions). Asking a novice to guess an unseen secondary rule wastes working memory on blind search. Showing one clean worked example builds the initial schema; once familiarity arrives, Expertise Reversal kicks in and heavy guidance must fade out.",
    keyFindings: [
      {
        label: "Worked examples outperform unguided guessing for novices on secondary skills",
        detail:
          "Sweller and Cooper (1985) and Kirschner, Sweller, and Clark (2006) show across controlled studies that novices studying worked examples learn faster, make fewer errors, and transfer better than novices forced into minimally guided discovery.",
        citationIds: ["geary-2008", "sweller-cooper-1985", "kirschner-2006"],
      },
      {
        label: "Guidance must fade as competence grows (Expertise Reversal & KLI)",
        detail:
          "Kalyuga et al. (2003) show that explicit step-by-step demonstrations help novices strongly yet slow down experienced learners. Koedinger, Corbett, and Perfetti's (2012) KLI framework matches demonstration, practice, and sense-making to the exact type of knowledge being learned.",
        citationIds: ["kalyuga-2003", "koedinger-2012"],
      },
    ],
    caveatsAndLimits: [
      "Worked examples slide into passive watching if they run too long without an immediate child attempt or self-explanation prompt.",
      "On open-ended Wonder Wall observation cards (where a child can reason from what they see), asking the child to predict first still sparks genuine curiosity.",
    ],
    citations: [
      {
        id: "geary-2008",
        authors: "Geary, D. C.",
        year: "2008",
        title: "An evolutionarily informed education science",
        venue: "Educational Psychologist, 43(4), 179–195",
        url: "https://doi.org/10.1080/00461520802392133",
        linkLabel: "DOI",
        finding: "Distinguishes biologically primary skills from biologically secondary academic domains requiring explicit instruction.",
      },
      {
        id: "sweller-cooper-1985",
        authors: "Sweller, J., & Cooper, G. A.",
        year: "1985",
        title: "The use of worked examples as a substitute for problem solving in learning algebra",
        venue: "Cognition and Instruction, 2(1), 59–89",
        url: "https://doi.org/10.1207/s1532690xci0201_3",
        linkLabel: "DOI",
        finding: "Establishes the Worked-Example Effect: novices studying worked examples learn faster and solve transfer problems better.",
      },
      {
        id: "kirschner-2006",
        authors: "Kirschner, P. A., Sweller, J., & Clark, R. E.",
        year: "2006",
        title: "Why minimal guidance during instruction does not work: An analysis of the failure of constructivist, discovery, problem-based, experiential, and inquiry-based teaching",
        venue: "Educational Psychologist, 41(2), 75–86",
        url: "https://doi.org/10.1207/s15326985ep4102_1",
        linkLabel: "DOI",
        finding: "Reviews empirical evidence showing unguided discovery overloads novice working memory.",
      },
      {
        id: "kalyuga-2003",
        authors: "Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J.",
        year: "2003",
        title: "The expertise reversal effect",
        venue: "Educational Psychologist, 38(1), 23–31",
        url: "https://doi.org/10.1207/S15326985EP3801_4",
        linkLabel: "DOI",
        finding: "Proves explicit guidance that helps novices reverses and hinders experienced learners—scaffolding must fade.",
      },
      {
        id: "koedinger-2012",
        authors: "Koedinger, K. R., Corbett, A. T., & Perfetti, C.",
        year: "2012",
        title: "The Knowledge-Learning-Instruction Framework: Bridging the science-practice chasm to enhance robust student learning",
        venue: "Cognitive Science, 36(5), 757–798",
        url: "https://doi.org/10.1111/j.1551-6709.2012.01245.x",
        linkLabel: "DOI",
        finding: "Maps facts, procedures, and conceptual principles to distinct instructional events rather than one-size-fits-all prompting.",
      },
    ],
  },
  {
    slug: "guarded-practice-vs-ai-crutches",
    title: "Guarded Practice vs. AI Crutches",
    dateUpdated: "7 December 2026",
    conclusion:
      "Unguarded chatbots that give answers boost practice performance (+48%) while cutting unassisted exam scores (-17%), whereas step-level Socratic tutoring nearly matches 1-on-1 human tutoring (d = 0.76 vs. 0.79).",
    whyItMattersToQuark:
      "Governs Principle 6 (Hint, don't tell during practice): during guided practice, the child must attempt first, hints never hand over the answer, Speech-to-Text never receives answer-key biasing, and the final rung hands off to a parent at home.",
    principleNumbers: [6],
    mechanism:
      "When software writes out the answer during practice, the student bypasses the exact retrieval effort that strengthens memory—creating an illusion of fluency that collapses once the tool is removed. Step-level hints keep the child doing the cognitive work at each step while preventing dead-end frustration.",
    keyFindings: [
      {
        label: "Unguarded AI cuts unassisted exam scores by -17%; hint-only guardrails remove the harm",
        detail:
          "In a 2025 PNAS randomized controlled trial of nearly 1,000 high school math students, Bastani et al. found unguarded GPT boosted practice +48% but harmed subsequent unassisted exam performance by -17% versus no AI. A safeguarded tutor giving hints instead of answers boosted practice +127% and eliminated the -17% exam drop.",
        citationIds: ["bastani-2025"],
      },
      {
        label: "Step-based tutoring (d = 0.76) nearly matches 1-on-1 human tutoring (d = 0.79)",
        detail:
          "VanLehn's meta-analysis found step-based intelligent tutoring systems closely approach human tutoring (d = 0.76 vs. 0.79), whereas answer-only systems lag far behind (d = 0.31). High-dosage tutoring reviews confirm large, consistent gains over conventional classroom instruction.",
        citationIds: ["vanlehn-2011", "bloom-1984", "nickow-2020"],
      },
    ],
    caveatsAndLimits: [
      "In Bastani et al. (2025), the safeguarded hint tutor prevented the -17% drop and matched no-AI controls on the final exam, showing that hints alone are not enough—practice must still transition to unassisted retrieval.",
      "Poorly tuned hints that are too vague frustrate children; hints must target the specific step where the child got stuck and hand off calmly to a parent if stuck.",
    ],
    citations: [
      {
        id: "bastani-2025",
        authors: "Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R.",
        year: "2025",
        title: "Generative AI without guardrails can harm learning: Evidence from high school mathematics",
        venue: "Proceedings of the National Academy of Sciences (PNAS), 122(26)",
        url: "https://doi.org/10.1073/pnas.2422633122",
        linkLabel: "DOI",
        finding: "RCT (~1,000 students): unguarded AI +48% practice / -17% unassisted exam; safeguarded hint tutor +127% practice with no exam drop.",
      },
      {
        id: "vanlehn-2011",
        authors: "VanLehn, K.",
        year: "2011",
        title: "The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems",
        venue: "Educational Psychologist, 46(4), 197–221",
        url: "https://doi.org/10.1080/00461520.2011.611369",
        linkLabel: "DOI",
        finding: "Human tutoring d = 0.79, step-based ITS d = 0.76, answer-based systems d = 0.31 over classroom baselines.",
      },
      {
        id: "bloom-1984",
        authors: "Bloom, B. S.",
        year: "1984",
        title: "The 2 Sigma Problem: The search for methods of group instruction as effective as one-to-one tutoring",
        venue: "Educational Researcher, 13(6), 4–16",
        url: "https://doi.org/10.3102/0013189X013006004",
        linkLabel: "DOI",
        finding: "Classic controlled studies comparing 1-on-1 mastery tutoring against conventional classroom instruction.",
      },
      {
        id: "nickow-2020",
        authors: "Nickow, A., Oreopoulos, P., & Quan, V.",
        year: "2020",
        title: "The impressive effects of tutoring on PreK–12 learning: A systematic review and meta-analysis of the experimental evidence",
        venue: "NBER Working Paper No. 27476 / Annenberg EdWorkingPaper 20-267",
        url: "https://doi.org/10.3386/w27476",
        linkLabel: "NBER / DOI",
        finding: "Meta-analysis of 96 randomized studies confirming consistent, substantial gains from 1-on-1 and small-group tutoring.",
      },
    ],
  },
  {
    slug: "spaced-retrieval-external-benchmarks",
    title: "Spaced Retrieval & External Benchmarks",
    dateUpdated: "7 December 2026",
    conclusion:
      "Unassisted retrieval and spaced review are the highest-utility drivers of durable memory, and independent external standardized tests—not self-made internal dashboards—are the only honest proof of mastery.",
    whyItMattersToQuark:
      "Governs Principles 7 and 8: rigorous Subject Cartridges verify mastery via zero-hint checks (hints_used = 0) scheduled weeks later in review_queue, benchmarked over time against real outside exams (Iowa/SAT-10/MAP, NAEP/TIMSS, later CLEP/AP)—while the Wonder Wall remains test-free curiosity.",
    principleNumbers: [7, 8],
    mechanism:
      "Immediate success right after a hint reflects short-term working memory, not long-term retention. Pulling an answer cold from long-term memory after days or weeks strengthens retrieval pathways dramatically. Meanwhile, software that writes its own end-of-unit quizzes routinely inflates apparent gains compared to independent standardized exams.",
    keyFindings: [
      {
        label: "Practice testing and distributed spacing are the only two 'High Utility' study methods",
        detail:
          "Dunlosky et al. (2013) evaluated ten common study strategies across ages and subjects and rated only unassisted practice testing (retrieval) and distributed practice (spacing) as High Utility—far ahead of rereading or highlighting.",
        citationIds: ["dunlosky-2013"],
      },
      {
        label: "Self-made tests inflate gains (d ≈ 0.73) compared with external standardized exams (d ≈ 0.13–0.37)",
        detail:
          "Kulik and Fletcher's (2016) meta-analysis of 50 tutoring evaluations exposed a large gap between locally constructed tests and independent standardized assessments—proving why a tutoring platform must never grade its own homework.",
        citationIds: ["kulik-fletcher-2016"],
      },
    ],
    caveatsAndLimits: [
      "Cold checks must stay calm and diagnostic—never timed high-stakes punishment—and belong in rigorous Subject Cartridges, not on the exploratory Wonder Wall.",
      "Standardized exams verify foundational academic transfer well, but still miss vital parts of a full education (character, writing voice, laboratory craft, oral discussion) carried by the off-screen 20%.",
    ],
    citations: [
      {
        id: "dunlosky-2013",
        authors: "Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T.",
        year: "2013",
        title: "Improving students' learning with effective learning techniques: Promising directions from cognitive and educational psychology",
        venue: "Psychological Science in the Public Interest, 14(1), 4–58",
        url: "https://doi.org/10.1177/1529100612453266",
        linkLabel: "DOI",
        finding: "Rates unassisted practice testing and distributed spacing as the two highest-utility learning techniques.",
      },
      {
        id: "kulik-fletcher-2016",
        authors: "Kulik, J. A., & Fletcher, J. D.",
        year: "2016",
        title: "Effectiveness of intelligent tutoring systems: A meta-analytic review",
        venue: "Review of Educational Research, 86(1), 42–78",
        url: "https://doi.org/10.3102/0034654315581420",
        linkLabel: "DOI",
        finding: "Meta-analysis of 50 ITS evaluations showing much larger median gains on local tests (d ≈ 0.73) than independent standardized tests (d ≈ 0.13–0.37).",
      },
    ],
  },
];

export const OPEN_QUESTIONS_QUEUE: readonly OpenResearchQuestion[] = [
  {
    id: "game-mechanics-vs-hooks",
    title: "Game mechanics that teach vs. entertainment hooks",
    question:
      "When does a concrete simulation mechanic (like Trading Boat's cargo math) deepen genuine intuition, versus when do streaks, points, and avatars trigger the overjustification effect?",
    whyItMatters:
      "Sets a clear review line for community-contributed Cartridges so Quark keeps meaningful simulations while rejecting engagement traps.",
  },
  {
    id: "oral-reading-vs-paper-reading",
    title: "Oral reading fluency, synchronized read-along & physical paper books",
    question:
      "Where does synchronized read-along audio help build decoding and vocabulary, and where do meta-analyses show paper books outperform screens for sustained comprehension?",
    whyItMatters:
      "Guides when Quark reads aloud, when it steps back so a child decodes independently, and how to pair screens with real books.",
  },
  {
    id: "external-standardized-benchmarks-practice",
    title: "External standardized benchmarks in practice",
    question:
      "How should Mastery Cartridges align with independent normed exams (Iowa/SAT-10/MAP, NAEP/TIMSS, CLEP/AP) without degenerating into narrow test-prep tricks?",
    whyItMatters:
      "Keeps the Full Omakase homeschool spine accountable to outside reality without losing deep understanding.",
  },
  {
    id: "handwriting-and-offscreen-20",
    title: "Handwriting, paper scratchwork & the off-screen 20%",
    question:
      "What does cognitive and motor-learning research show about writing by hand, working math on paper, and physical labs that screens consistently miss?",
    whyItMatters:
      "Turns the off-screen 20% into clear, practical routines parents can run at the kitchen table.",
  },
];

export function getConceptBySlug(slug: string): ResearchConcept | undefined {
  return RESEARCH_CONCEPTS.find((concept) => concept.slug === slug);
}

export function getConceptsForPrinciple(principle: CoreDesignPrinciple): ResearchConcept[] {
  return principle.conceptSlugs
    .map((slug) => getConceptBySlug(slug))
    .filter((concept): concept is ResearchConcept => Boolean(concept));
}
