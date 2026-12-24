import { createHash } from "node:crypto";
import { INQUIRY_UNITS, WALL_CARTRIDGES, type InquiryUnit, type WallCartridgeSpec } from "./wall-cartridges";

// The Commons as it starts: the canonical skills, the six Wonder Wall Cartridges and their first
// approved units. `npm run wall:seed` writes these to Postgres and their read-aloud clips to R2.
//
// For whoever writes the next unit:
//   - A passage is made of single sentences, one per entry in `phrases`, and never gives away the
//     answer to its own question. A later layer opens by saying plainly what the last one found.
//   - `accepted` is for the word rule, which judges when no model can be reached: a phrase counts
//     when all of its words are in the answer. `rubric` tells the live judge what counts as right.
//   - `subject_tags` name the subject itself ("voyaging-canoe"), never a whole field ("history"):
//     two units that share a tag are kept out of the same week.
//   - Use straight apostrophes. An ʻokina or a kahakō marks a Hawaiian word, and is spoken as one.
//   - Pictures are the site's own /wall-media files, or an inline SVG diagram.

type InquiryId = Exclude<WallCartridgeSpec["id"], "boat">;

export type CatalogSkill = { key: string; domains: string[]; title: string; summary: string; search_terms: string[]; grade_band: string };

export const CATALOG_SKILLS: readonly CatalogSkill[] = [
  {
    key: "art.visual.perspective",
    domains: ["art", "math"],
    title: "Linear perspective",
    summary: "Seeing how slanting lines and shrinking sizes make a flat picture look deep.",
    search_terms: ["perspective", "vanishing point", "depth", "drawing"],
    grade_band: "3-6",
  },
  {
    key: "art.visual.composition",
    domains: ["art"],
    title: "Reading a picture",
    summary: "Working out what a picture says from gesture, placement and light.",
    search_terms: ["composition", "gesture", "looking at art"],
    grade_band: "3-6",
  },
  {
    key: "science.engineering.optics",
    domains: ["science", "engineering"],
    title: "Mirrors and light",
    summary: "How a mirror's shape, size and coating decide which light it gathers.",
    search_terms: ["mirror", "telescope", "infrared", "light"],
    grade_band: "4-7",
  },
  {
    key: "science.engineering.stability",
    domains: ["science", "engineering"],
    title: "Balance and stability",
    summary: "Why a wide base resists tipping over, on land and on water.",
    search_terms: ["balance", "stability", "tipping", "boats"],
    grade_band: "3-6",
  },
  {
    key: "music.harmony.canon",
    domains: ["music"],
    title: "Rounds and canons",
    summary: "Hearing one melody overlap with itself.",
    search_terms: ["round", "canon", "harmony", "bach"],
    grade_band: "3-6",
  },
  {
    key: "music.harmony.intervals",
    domains: ["music", "math"],
    title: "Intervals and motifs",
    summary: "Hearing how far apart two notes are, and following a short musical idea.",
    search_terms: ["interval", "motif", "pitch", "beethoven"],
    grade_band: "3-6",
  },
  {
    key: "world.engineering.roman-arches",
    domains: ["history", "engineering", "geography"],
    title: "Roman arches and aqueducts",
    summary: "How Roman builders moved water with gravity and held up stone without mortar.",
    search_terms: ["rome", "aqueduct", "arch", "gravity"],
    grade_band: "4-7",
  },
  {
    key: "world.navigation.wayfinding",
    domains: ["history", "geography", "science"],
    title: "Wayfinding",
    summary: "Finding the way across open ocean by stars and swells.",
    search_terms: ["navigation", "stars", "ocean", "polynesia", "hawaii"],
    grade_band: "4-7",
  },
  {
    key: "story.fables.aesop",
    domains: ["literature"],
    title: "Aesop's fables",
    summary: "Retelling a fable and saying what it means in your own words.",
    search_terms: ["fable", "aesop", "story", "moral"],
    grade_band: "1-5",
  },
  {
    key: "math.times-3-4",
    domains: ["math"],
    title: "Times tables: 3s and 4s",
    summary: "Multiplying by 3 and by 4.",
    search_terms: ["multiplication", "times tables", "3s", "4s"],
    grade_band: "3",
  },
  {
    key: "math.times-5-6",
    domains: ["math"],
    title: "Times tables: 5s and 6s",
    summary: "Multiplying by 5 and by 6.",
    search_terms: ["multiplication", "times tables", "5s", "6s"],
    grade_band: "3",
  },
];

type CartridgeEntry = { kind: "exploration" | "practice"; domains: string[]; skill_keys: string[]; summary: string };

const CARTRIDGE_ENTRIES: Record<WallCartridgeSpec["id"], CartridgeEntry> = {
  look: {
    kind: "exploration",
    domains: ["art", "math", "history"],
    skill_keys: ["art.visual.perspective", "art.visual.composition"],
    summary: "A picture to look at closely, with one idea you can see in it.",
  },
  wonder: {
    kind: "exploration",
    domains: ["science", "engineering"],
    skill_keys: ["science.engineering.optics", "science.engineering.stability"],
    summary: "How something works, and why it was made that way.",
  },
  listen: {
    kind: "exploration",
    domains: ["music", "math"],
    skill_keys: ["music.harmony.canon", "music.harmony.intervals"],
    summary: "Something to hear, with one musical idea to listen for.",
  },
  world: {
    kind: "exploration",
    domains: ["history", "geography", "engineering"],
    skill_keys: ["world.engineering.roman-arches", "world.navigation.wayfinding"],
    summary: "Real people, places and decisions.",
  },
  story: {
    kind: "exploration",
    domains: ["literature"],
    skill_keys: ["story.fables.aesop"],
    summary: "A fable, myth or poem to retell in your own words.",
  },
  boat: {
    kind: "practice",
    domains: ["math"],
    skill_keys: ["math.times-3-4", "math.times-5-6"],
    summary: "Trading at a harbor market, one times table at a time.",
  },
};

export const CATALOG_CARTRIDGES = WALL_CARTRIDGES.map((cartridge) => ({
  id: cartridge.id,
  version: "1.0.0",
  title: cartridge.word,
  status: "approved" as const,
  ...CARTRIDGE_ENTRIES[cartridge.id],
  bundle_hash: createHash("sha256").update(cartridge.srcDoc).digest("hex"),
}));

const svg = (viewBox: string, body: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" font-family="Georgia, serif">${body}</svg>`)}`;

const TWO_HULLS_DIAGRAM = svg(
  "0 0 720 360",
  `<rect width="720" height="360" fill="#f4f0e6"/>
<path d="M0 220 Q45 205 90 220 T180 220 T270 220 T360 220 T450 220 T540 220 T630 220 T720 220 V360 H0 Z" fill="#a9c9d6"/>
<g transform="rotate(24 170 215)"><path d="M140 180 H200 Q200 255 170 262 Q140 255 140 180 Z" fill="#8a5a34" stroke="#4d3019" stroke-width="3"/></g>
<path d="M232 150 A78 78 0 0 1 258 208" fill="none" stroke="#9b3d2e" stroke-width="5"/><path d="M258 222 L246 202 L270 202 Z" fill="#9b3d2e"/>
<path d="M420 180 H470 Q470 255 445 262 Q420 255 420 180 Z M600 180 H650 Q650 255 625 262 Q600 255 600 180 Z" fill="#8a5a34" stroke="#4d3019" stroke-width="3"/>
<rect x="405" y="164" width="260" height="18" rx="4" fill="#c79a63" stroke="#4d3019" stroke-width="3"/>
<g font-size="26" fill="#1c221e" text-anchor="middle"><text x="170" y="330">One hull</text><text x="535" y="330">Two hulls, set apart</text></g>`,
);

const RISING_STAR_DIAGRAM = svg(
  "0 0 720 360",
  `<rect width="720" height="360" fill="#16283a"/>
<rect y="250" width="720" height="110" fill="#23506b"/>
<path d="M0 250 H720" stroke="#d8e6ec" stroke-width="2"/>
<path d="M560 250 Q500 130 380 60" fill="none" stroke="#f1d78a" stroke-width="2" stroke-dasharray="6 9"/>
<g fill="#f6e3a1"><circle cx="560" cy="248" r="9"/><circle cx="515" cy="172" r="7"/><circle cx="450" cy="105" r="6"/><circle cx="380" cy="60" r="5"/></g>
<g fill="#dfe8ec"><circle cx="90" cy="70" r="2.5"/><circle cx="190" cy="140" r="2"/><circle cx="260" cy="50" r="2.5"/><circle cx="640" cy="90" r="2.5"/><circle cx="140" cy="205" r="2"/></g>
<path d="M130 292 Q200 318 290 290 L282 304 Q205 332 138 306 Z" fill="#c79a63"/>
<path d="M205 296 V190 Q258 236 212 290 Z" fill="#e9dcc0"/>
<text x="560" y="300" font-size="22" fill="#f4f0e6" text-anchor="middle">where this star always rises</text>`,
);

export type CatalogUnit = {
  cartridgeId: InquiryId;
  domains: string[];
  subjectTags: string[];
  readingBand: "read_to" | "reads_alone" | "chapter_books" | "fluent";
  lens: "build" | "story" | "compete" | "collect" | "explore" | "care" | "humor";
  payload: InquiryUnit;
};

const { look, wonder, listen, world, story } = INQUIRY_UNITS;

export const CATALOG_UNITS: readonly CatalogUnit[] = [
  // ----- Look -----
  {
    cartridgeId: "look",
    domains: ["art", "math"],
    subjectTags: ["school-of-athens", "raphael", "linear-perspective"],
    readingBand: "chapter_books",
    lens: "explore",
    payload: {
      ...look,
      tagline: "Raphael: The School of Athens",
      relatedUnit: look.relatedUnit && {
        ...look.relatedUnit,
        subjectKey: "art.hokusai-great-wave",
        subjectTags: ["great-wave", "hokusai", "japanese-prints", "mount-fuji"],
        domains: ["art"],
      },
    },
  },
  {
    cartridgeId: "look",
    domains: ["art", "history"],
    subjectTags: ["school-of-athens", "plato", "aristotle", "greek-philosophy"],
    readingBand: "chapter_books",
    lens: "story",
    payload: {
      unitId: "look-athens-two-hands",
      subjectKey: "art.school-of-athens-gestures",
      tagline: "Raphael: Two Hands, Two Ideas",
      skillKeys: ["art.visual.composition"],
      media: look.media,
      layers: [
        {
          title: "Two Hands, Two Ideas",
          phrases: [
            "In the middle of Raphael's painting, two teachers walk side by side, talking.",
            "The older one is Plato, and his finger points straight up.",
            "The younger one is Aristotle, and his open hand reaches out level above the ground.",
            "Plato loved perfect ideas that no one has ever seen, and Aristotle cracked open hens' eggs to watch how chicks grow.",
          ],
          question: "What do you think each man's hand is saying about where to look for the truth?",
          accepted: [
            "ideas above",
            "ideas heaven",
            "idea mind",
            "heaven",
            "by imagining",
            "imagination",
            "world around",
            "real world",
            "real things",
            "nature",
            "things around",
            "down here",
            "earth",
            "things you can see",
            "study things",
            "observe",
            "touch",
          ],
          rubric:
            "Right: Plato's raised finger points to ideas above us, found by thinking, or Aristotle's level hand points to the world around us, which we can see and study. The heart of either side counts. Only describing them ('two guys in robes', 'one points up') does not say what the hands mean, so it is not_yet.",
          hints: [
            "Plato's finger points away from everything in the room, so ask what can only be found with your mind.",
            "Aristotle's hand stays level with the people and the floor, so ask what he could learn from right there.",
          ],
          handoff: "Ask at dinner which hand each person would side with, and say which one you would pick and why.",
        },
        {
          title: "Walking Side by Side",
          phrases: [
            "Plato's hand points to ideas we reach by thinking, and Aristotle's points to the world we can see and touch.",
            "Aristotle was Plato's student for about twenty years, and he still disagreed with him.",
            "Raphael could have put one of them in a corner, but he gave them the center together.",
          ],
          question: "Why might Raphael have wanted two men who disagreed to share the most important place?",
          accepted: [
            "both right",
            "both matter",
            "both important",
            "both good",
            "need both",
            "both ways",
            "respect",
            "learn from each other",
            "listen each other",
            "still friends",
            "equal",
            "fair",
          ],
          rubric:
            "Right: both ways of looking for the truth matter, or people can disagree and still respect and learn from each other. Not right: there was no room elsewhere, or one of them was the winner.",
          hints: [
            "Think of someone you like who sees a question differently from you.",
            "If Raphael thought only one of them was worth hearing, where would he have put the other?",
          ],
          handoff: "Ask Mom or Dad about a time they disagreed with a friend and learned something from it.",
        },
      ],
    },
  },

  // ----- Wonder -----
  {
    cartridgeId: "wonder",
    domains: ["science", "engineering"],
    subjectTags: ["james-webb-telescope", "space-telescopes", "infrared-light"],
    readingBand: "chapter_books",
    lens: "build",
    payload: { ...wonder, tagline: "James Webb Space Telescope Mirror" },
  },
  {
    cartridgeId: "wonder",
    domains: ["science", "engineering", "history"],
    subjectTags: ["voyaging-canoe", "double-hull", "balance"],
    readingBand: "chapter_books",
    lens: "explore",
    payload: {
      unitId: "wonder-two-hulls",
      subjectKey: "engineering.double-hull-stability",
      tagline: "The Canoe With Two Hulls",
      skillKeys: ["science.engineering.stability"],
      media: {
        src: TWO_HULLS_DIAGRAM,
        alt: "A diagram of two boats seen from the front: on the left a single narrow hull tipping over in the water, on the right two narrow hulls set apart and joined by a deck, sitting level",
        caption: "One narrow hull, and two joined by a deck",
        source: "Quark Tutor diagram",
        license: "CC BY 4.0",
      },
      doorstepPhrases: [
        "Polynesian sailors crossed the open ocean in canoes made of two narrow hulls, set apart and joined by a deck.",
        "One narrow hull on its own rolls over like a floating log.",
      ],
      layers: [
        {
          title: "Two Hulls, Set Apart",
          phrases: [
            "Long before engines, Polynesian sailors crossed thousands of miles of open ocean in voyaging canoes.",
            "They joined two narrow hulls side by side, with a deck tied across the gap.",
            "A narrow hull slips easily through the water, but one on its own rolls over like a floating log.",
          ],
          question: "How does setting two hulls apart keep the canoe from rolling over?",
          accepted: [
            "wide",
            "wider",
            "balance",
            "balanced",
            "spread out",
            "like legs",
            "like feet",
            "two feet",
            "push back",
            "pushes up",
            "hold each other",
            "holds other",
            "other side",
            "both sides",
            "steady",
            "stable",
          ],
          rubric:
            "Right: two hulls set apart make a wide base, so when the canoe tips, the hull on that side pushes back up. Comparing it to standing with your feet apart counts. Not right: only that two hulls are stronger, heavier or faster.",
          hints: [
            "Stand with your feet together and then with your feet apart, and notice when it is easier to be pushed over.",
            "When a wave tips the canoe to one side, think about what the water does to the hull on that side.",
          ],
          handoff: "Float a pencil in a bowl of water and watch it roll, then tape two pencils under a card with Mom or Dad and try again.",
        },
        {
          title: "Light and Quick",
          phrases: [
            "Two hulls set apart hold the canoe steady, the way your feet do when you spread them.",
            "Other shipbuilders found a different answer: one fat hull with heavy stones in the bottom.",
            "That is steady too, but a fat, heavy hull has to shove a great deal of water out of its way.",
          ],
          question: "On a voyage of two thousand miles, what does the two-hulled canoe gain over the fat, heavy ship?",
          accepted: [
            "fast",
            "faster",
            "speed",
            "quick",
            "quicker",
            "light",
            "lighter",
            "less water",
            "sooner",
            "less time",
            "fewer days",
            "less food",
            "easier to move",
            "easier to push",
          ],
          rubric:
            "Right: it is lighter or faster because it pushes less water aside, so the trip takes fewer days or needs less food. Not right: it is steadier, or it holds more.",
          hints: [
            "Think about pulling your hand through bathwater flat, and then edge first.",
            "If the trip takes fewer days, think about how much food and water the crew must carry.",
          ],
          handoff: "Look for a boat with two hulls the next time you are near a harbor, and tell someone why the gap is there.",
        },
      ],
    },
  },

  // ----- Listen -----
  {
    cartridgeId: "listen",
    domains: ["music"],
    subjectTags: ["musical-round", "canon", "bach"],
    readingBand: "chapter_books",
    lens: "build",
    payload: { ...listen, tagline: "Bach's Canon & Two-Voice Round" },
  },
  {
    cartridgeId: "listen",
    domains: ["music", "math"],
    subjectTags: ["beethoven", "fifth-symphony", "musical-motif"],
    readingBand: "reads_alone",
    lens: "collect",
    payload: {
      unitId: "listen-four-notes",
      subjectKey: "music.beethoven-fifth-motif",
      tagline: "Beethoven's Four Notes",
      skillKeys: ["music.harmony.intervals"],
      audioMotif: "fifth",
      vocabNotes: [
        { word: "Motif", note: "A short musical idea that keeps coming back." },
        { word: "Interval", note: "The distance between two notes." },
      ],
      layers: [
        {
          title: "Four Notes",
          phrases: [
            "Tap Play Four-Note Motif below and listen.",
            "Beethoven opened his Fifth Symphony with just these four notes: three quick ones, all the same, and then a long one.",
            "A short musical idea that keeps coming back is called a motif.",
          ],
          question: "Does the long note go up higher than the three quick ones, or down lower?",
          accepted: ["lower", "down", "drops", "drop", "falls", "fell", "sinks", "deeper"],
          rubric: "Right: it goes down, or is lower. Not right: higher, the same, or both. Saying only that it is longer is close.",
          hints: [
            "Hum the three quick notes and then the long one, and feel whether your voice climbs or sinks.",
            "Draw the tune in the air with one finger while it plays, and see where your hand ends.",
          ],
          handoff: "Clap the four notes, quick quick quick long, and see if someone at home can name the tune.",
        },
        {
          title: "The Same Shape Again",
          phrases: [
            "The long note drops lower, and the distance between two notes is called an interval.",
            "Beethoven built most of the first movement from this one small motif.",
            "He starts it on high notes and on low ones, loudly and softly, and you can still tell what it is.",
          ],
          question: "What stays the same about the motif when it starts on a different note?",
          accepted: [
            "rhythm",
            "pattern",
            "shape",
            "beat",
            "three quick",
            "three short",
            "short long",
            "quick long",
            "same drop",
            "goes down",
            "timing",
          ],
          rubric:
            "Right: its rhythm or shape, three quick notes and a long one that drops. Naming the rhythm, the pattern or the drop is enough. Not right: the notes themselves, or how loud it is.",
          hints: [
            "Clap the motif without singing it, and ask what is still there.",
            "Sing the first line of Happy Birthday starting high, and then starting low, and notice what did not change.",
          ],
          handoff: "Make up a four-note motif with Mom or Dad, and take turns playing it on a table, a pot and a window.",
        },
      ],
    },
  },

  // ----- World -----
  {
    cartridgeId: "world",
    domains: ["history", "engineering", "geography"],
    subjectTags: ["pont-du-gard", "ancient-rome", "aqueducts", "stone-arches"],
    readingBand: "chapter_books",
    lens: "build",
    payload: { ...world, tagline: "Roman Aqueduct: The Pont du Gard" },
  },
  {
    // Shares "voyaging-canoe" with Wonder's two hulls on purpose: the two are never in one week.
    cartridgeId: "world",
    domains: ["history", "geography", "science"],
    subjectTags: ["voyaging-canoe", "wayfinding", "hokulea", "polynesian-navigation"],
    readingBand: "chapter_books",
    lens: "explore",
    payload: {
      unitId: "world-hokulea-wayfinding",
      subjectKey: "history.hokulea-1976-voyage",
      tagline: "Hōkūleʻa: Steering by the Stars",
      skillKeys: ["world.navigation.wayfinding"],
      media: {
        src: RISING_STAR_DIAGRAM,
        alt: "A diagram of a sailing canoe on a dark sea at night, with one star shown rising from a single point on the horizon and climbing in a curve across the sky",
        caption: "One star, rising from its own place on the horizon",
        source: "Quark Tutor diagram",
        license: "CC BY 4.0",
      },
      vocabNotes: [
        { word: "Waʻa", note: "The Hawaiian word for canoe." },
        { word: "Hōkūleʻa", note: "The canoe's name, Star of Gladness. It is the Hawaiian name of a bright star that passes straight over Hawaiʻi." },
        { word: "Wayfinding", note: "Finding the way by stars, swells, wind and birds." },
      ],
      doorstepPhrases: [
        "In 1976 the canoe Hōkūleʻa sailed from Hawaiʻi to Tahiti with no map and no compass.",
        "The navigator knew that each star rises out of the sea at its own place, the same place every night.",
      ],
      layers: [
        {
          title: "A Star Has Its Own Place",
          phrases: [
            "In 1976 the great double-hulled waʻa Hōkūleʻa sailed more than two thousand miles from Hawaiʻi to Tahiti.",
            "Her navigator, Mau Piailug, used no map, no compass and no clock.",
            "He had studied the night sky since he was a small boy, and he knew that each star rises out of the sea at its own place, the same place every night.",
          ],
          question: "How could watching a star rise tell him which way to steer?",
          accepted: [
            "direction",
            "same place",
            "same spot",
            "points",
            "like a compass",
            "east",
            "follow star",
            "steer toward",
            "head toward",
            "aim toward",
            "marks",
            "knows where",
          ],
          rubric:
            "Right: a star that always rises in the same place marks a direction, so he can steer toward it or keep it at the same side of the canoe. Not right: the star moves with the canoe, or it lights the way.",
          hints: [
            "Think about what you can do with something that is always found in the same place.",
            "If you know one star always rises in the east, think about how you would find the south.",
          ],
          handoff: "Pick one bright star tonight with someone at home, notice which roof or tree it sits above, and look again tomorrow at the same time.",
        },
        {
          title: "When Clouds Cover the Stars",
          phrases: [
            "A rising star marks a direction, so a navigator can hold a course by it.",
            "On cloudy nights Mau Piailug used the ocean swells, long waves sent by faraway winds that can roll from the same direction for days.",
            "He could lie down in the hull and feel them rock the canoe.",
          ],
          question: "With no stars to see, how could the swells tell him that the canoe had turned?",
          accepted: [
            "feel different",
            "feel differently",
            "rock different",
            "rock differently",
            "rocking change",
            "rocking changed",
            "different side",
            "other side",
            "different direction",
            "different way",
            "different angle",
            "hit side",
            "feeling changes",
          ],
          rubric:
            "Right: the swells keep coming from the same direction, so if the canoe turns, they hit a different side and the rocking feels different. Not right: the swells get bigger, or push the canoe the right way.",
          hints: [
            "Think about how it feels in a pool when waves reach you from the front, and then from the side.",
            "If the swells have not changed but the rocking has, what must have turned?",
          ],
          handoff: "Close your eyes near a fan while Mom or Dad turns you slowly, and point to where the wind is coming from.",
        },
      ],
    },
  },

  // ----- Story -----
  {
    cartridgeId: "story",
    domains: ["literature"],
    subjectTags: ["crow-and-pitcher", "problem-solving"],
    readingBand: "chapter_books",
    lens: "story",
    payload: { ...story, tagline: "Aesop: The Crow and the Pitcher" },
  },
  {
    cartridgeId: "story",
    domains: ["literature"],
    subjectTags: ["tortoise-and-hare", "steady-effort"],
    readingBand: "reads_alone",
    lens: "compete",
    payload: {
      unitId: "story-aesop-tortoise-hare",
      subjectKey: "literature.aesop-tortoise-hare",
      tagline: "Aesop: The Tortoise and the Hare",
      skillKeys: ["story.fables.aesop"],
      layers: [
        {
          title: "The Tortoise and the Hare",
          phrases: [
            "A Hare teased a Tortoise for being slow, so the Tortoise asked him to race.",
            "The Hare shot ahead, looked back, saw no one, and lay down for a nap.",
            "The Tortoise went on walking, one step and then another.",
          ],
          question: "Who do you think finished first, and why?",
          accepted: ["tortoise", "turtle", "kept going", "kept walking", "keep going", "did not stop", "hare asleep", "hare slept", "rabbit slept"],
          rubric: "Right: the Tortoise, because he kept going or because the Hare slept. Naming the Tortoise with no reason is close. Not right: the Hare.",
          hints: [
            "The Hare is much faster, but think about how far he gets while he is asleep.",
            "Picture the road an hour later, with one of them still moving.",
          ],
          handoff: "Act out the race in slow motion with someone at home, and decide what the Hare says when he wakes up.",
        },
        {
          title: "The Hare's Mistake",
          phrases: [
            "The Tortoise won, because he kept going while the Hare slept.",
            "The Hare really was the faster runner, so speed was not his problem.",
          ],
          question: "What did the Hare believe that made him lie down in the middle of a race?",
          accepted: [
            "already won",
            "sure win",
            "easy win",
            "win easily",
            "going to win",
            "could not lose",
            "too sure",
            "too slow",
            "tortoise slow",
            "lots of time",
            "plenty of time",
            "enough time",
            "never catch",
            "not catch",
            "cannot catch",
            "no need to try",
          ],
          rubric:
            "Right: he was sure he had already won, or that the Tortoise was too slow to catch him, so he did not need to try. Only saying that he was tired is not_yet.",
          hints: [
            "Think about what he saw when he looked back down the road.",
            "Would he have stopped if the Tortoise had been right behind him?",
          ],
          handoff: "Ask Mom or Dad about something they finished by doing a little of it every day.",
        },
      ],
    },
  },
];

// A unit's row id, made from its unitId, so seeding again updates the same row.
export function catalogUnitRowId(unitId: string): string {
  const hex = createHash("sha256").update(`quark-commons-unit:${unitId}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

// The catalog's units as rows of `curriculum_units`. None touches a contested value point.
export const catalogUnitRows = () =>
  CATALOG_UNITS.map((unit) => ({
    id: catalogUnitRowId(unit.payload.unitId),
    cartridge_id: unit.cartridgeId,
    skill_keys: unit.payload.skillKeys,
    domains: unit.domains,
    subject_tags: unit.subjectTags,
    reading_band: unit.readingBand,
    lens: unit.lens,
    values_points: [] as number[],
    schema_version: 1,
    payload: unit.payload,
    approved: true,
  }));
