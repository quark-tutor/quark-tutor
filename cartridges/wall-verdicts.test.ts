import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { isCartridgeMessage, turnCommitProblem, type CartridgeToKernelMessage, type JudgeVerdict } from "@/kernel/bridge/protocol";
import { CATALOG_UNITS } from "./wall-catalog";
import { BOAT_SHELF, boatGoodsFrom, boatTagline, INQUIRY_UNITS, WALL_CARTRIDGES, type WallCartridgeSpec } from "./wall-cartridges";

// Runs a Cartridge's own embedded script, as the browser would, against a small stand-in page,
// and plays the Kernel's side of the wire: boot, an answer, a verdict, an acknowledgement.

type Posted = CartridgeToKernelMessage;
type Judge = Extract<Posted, { type: "cartridge:judge" }>["payload"];
type Commit = Extract<Posted, { type: "cartridge:commitTurn" }>["payload"];
type InquiryState = { unitId?: string; inRelated: boolean; layerIndex: number; hintsShown: number; layerCleared: boolean; branchedCount: number };

type FakeElement = {
  id: string;
  textContent: string;
  className: string;
  style: Record<string, string>;
  children: FakeElement[];
  innerHTML: string;
  onclick: (() => void) | null;
  appendChild(child: FakeElement): void;
  querySelectorAll(): FakeElement[];
  setAttribute(): void;
  getBoundingClientRect(): { height: number };
};

function fakeElement(id = ""): FakeElement {
  let html = "";
  const element: FakeElement = {
    id,
    textContent: "",
    className: "",
    style: {},
    children: [],
    onclick: null,
    get innerHTML() {
      return html;
    },
    set innerHTML(value: string) {
      html = value;
      element.children = [];
    },
    appendChild(child) {
      element.children.push(child);
    },
    querySelectorAll: () => [],
    setAttribute: () => undefined,
    getBoundingClientRect: () => ({ height: 400 }),
  };
  return element;
}

function mount(id: WallCartridgeSpec["id"]) {
  // The Cartridge's clock, moved by the test.
  const clock = { now: 1_000_000 };
  const spec = WALL_CARTRIDGES.find((c) => c.id === id)!;
  const script = spec.srcDoc.match(/<script>([\s\S]*?)<\/script>/)![1];
  const posted: Posted[] = [];
  const listeners: Array<(ev: { data: unknown }) => void> = [];
  const byId = new Map<string, FakeElement>();
  const element = (key: string) => byId.get(key) ?? byId.set(key, fakeElement(key)).get(key)!;
  // As in the Cartridge's own HTML, these two start hidden.
  element("status-msg").style.display = "none";
  element("deeper-choices").style.display = "none";

  const context = vm.createContext({
    window: {
      parent: {
        postMessage: (message: unknown) => {
          expect(isCartridgeMessage(message), `not a valid Cartridge message: ${JSON.stringify(message).slice(0, 120)}`).toBe(true);
          posted.push(JSON.parse(JSON.stringify(message)) as Posted);
        },
      },
      addEventListener: (type: string, listener: (ev: { data: unknown }) => void) => {
        if (type === "message") listeners.push(listener);
      },
    },
    document: {
      getElementById: (key: string) => element(key),
      createElement: () => fakeElement(),
      createTextNode: (text: string) => ({ ...fakeElement(), textContent: text }),
      querySelector: () => element(".card"),
    },
    requestAnimationFrame: (run: () => void) => run(),
    ResizeObserver: class {
      observe() {}
    },
    setInterval: () => 1,
    clearInterval: () => undefined,
    setTimeout: () => 1,
    Date: { now: () => clock.now },
  });
  new vm.Script(script, { filename: `${id}.srcdoc.js` }).runInContext(context);

  const send = (message: unknown) => listeners.forEach((listener) => listener({ data: message }));
  const of = <T extends Posted["type"]>(type: T) =>
    posted.filter((m) => m.type === type).map((m) => m.payload) as Array<Extract<Posted, { type: T }>["payload"]>;
  let revision = 0;

  const kernel = {
    posted,
    wait(ms: number) {
      clock.now += ms;
    },
    judges: () => of("cartridge:judge") as Judge[],
    commits: () => of("cartridge:commitTurn") as Commit[],
    status: () => (element("status-msg").style.display === "none" ? null : element("status-msg").textContent),
    clues: () => element("clues").children.map((child) => child.textContent),
    choices: () => element("deeper-choices").children,
    inputEnabled: () => [...of("cartridge:ready"), ...of("cartridge:updateLines")].at(-1)!.inputConfig.enabled,
    lineIds: () => [...of("cartridge:ready"), ...of("cartridge:updateLines")].at(-1)!.readableLines.map((line) => line.id),
    // What the child sees: an element's own text.
    text: (key: string) => element(key).textContent,
    children: (key: string) => element(key).children,
    lines: () => [...of("cartridge:ready"), ...of("cartridge:updateLines")].at(-1)!.readableLines,
    boot(state: Record<string, unknown> = {}, at = 0, given: { assignment?: unknown; settings?: unknown } = {}) {
      revision = at;
      send({ type: "kernel:boot", payload: { revision: at, state, mediaOrigin: "https://quarktutor.org", assignment: null, settings: {}, ...given } });
    },
    answer(text: string) {
      send({ type: "kernel:childInput", payload: { text, inputMode: "type" } });
    },
    // The Kernel's reply to the answer that is with the judge, then its acknowledgement of the turn.
    verdict(verdict: JudgeVerdict, requestId = kernel.judges().at(-1)!.requestId) {
      const before = kernel.commits().length;
      send({ type: "kernel:judgeResult", payload: { requestId, verdict, fallbackUsed: false } });
      const commit = kernel.commits()[before] as Commit | undefined;
      if (commit) {
        expect(commit.expectedRevision).toBe(revision);
        expect(turnCommitProblem(commit)).toBeNull();
        revision += 1;
        send({ type: "kernel:commitAck", payload: { requestId: commit.requestId, ok: true, revision, sessionAction: "continue" } });
      }
      return commit;
    },
    guess(text: string, verdict: JudgeVerdict) {
      kernel.answer(text);
      return kernel.verdict(verdict);
    },
  };
  return kernel;
}

const WONDER = INQUIRY_UNITS.wonder.layers[0];
const state = (commit: Commit | undefined) => commit!.nextState as InquiryState;

describe("Inquiry Cartridges — what a child sees for each of the judge's five verdicts", () => {
  it("sends the judge the question, the accepted answers, the clues showing and the exact passage the child read", () => {
    const wonder = mount("wonder");
    wonder.boot();
    wonder.answer("so it folds up");
    expect(wonder.judges()).toHaveLength(1);
    expect(wonder.judges()[0]).toEqual({
      requestId: expect.stringMatching(/^j-\d+-[a-z0-9]+$/),
      prompt: WONDER.question,
      acceptedAnswers: WONDER.accepted,
      childAnswer: "so it folds up",
      hintsShown: [],
      cardText: WONDER.phrases.join(" "),
      rubric: WONDER.rubric,
    });

    // With one clue showing, that clue goes along.
    wonder.verdict("not_yet");
    wonder.answer("because of the hinges");
    expect(wonder.judges()[1].hintsShown).toEqual([WONDER.hints[0]]);
  });

  it("judges one answer at a time: a second answer and a stale verdict are both ignored", () => {
    const wonder = mount("wonder");
    wonder.boot();
    wonder.answer("first answer");
    wonder.answer("second answer, sent while the first is with the judge");
    expect(wonder.judges().map((j) => j.childAnswer)).toEqual(["first answer"]);

    wonder.verdict("right", "j-some-other-request");
    expect(wonder.commits()).toHaveLength(0);
    expect(wonder.status()).toBeNull();

    expect(wonder.verdict("right")?.event.childInput).toBe("first answer");
    wonder.verdict("not_yet", wonder.judges()[0].requestId); // the same verdict arriving twice
    expect(wonder.commits()).toHaveLength(1);
  });

  it("not_a_guess: asks for a guess, saves no turn and uses no clue", () => {
    const wonder = mount("wonder");
    wonder.boot();
    const commit = wonder.guess("idk", "not_a_guess");
    expect(commit).toBeUndefined();
    expect(wonder.status()).toBe("Have a guess first. Any honest try is fine.");
    expect(wonder.clues()).toEqual([]);
    expect(wonder.inputEnabled()).toBe(true);
    // The child can answer again straight away.
    wonder.answer("it folds");
    expect(wonder.judges()).toHaveLength(2);
  });

  it("right: clears the layer and offers a way on", () => {
    const wonder = mount("wonder");
    wonder.boot();
    const commit = wonder.guess("so it could fold up to fit inside the rocket", "right");
    expect(commit?.event).toMatchObject({ mode: "explore", outcome: "right", hintsUsed: 0, inputMode: "type", skillKeys: ["science.engineering.optics"] });
    expect(commit?.event.parentSummary).toBe("Wonder (Origami in Space): answered Layer 1 right.");
    expect(state(commit)).toMatchObject({ layerCleared: true, hintsShown: 0, layerIndex: 0 });
    expect(wonder.status()).toBe("That's it! You can move on cleanly, or go deeper below if you're curious.");
    expect(wonder.choices().map((button) => button.textContent)).toEqual(["Go deeper", "Back to wall"]);
    expect(wonder.inputEnabled()).toBe(false);
  });

  it("not_yet with a clue left: opens the next clue calmly, with no word about the miss", () => {
    const wonder = mount("wonder");
    wonder.boot();
    const commit = wonder.guess("because hexagons look fancy", "not_yet");
    expect(commit?.event).toMatchObject({ mode: "explore", outcome: "miss", hintsUsed: 1 });
    expect(commit?.event.parentSummary).toBe("Wonder (Origami in Space): opened clue 1.");
    expect(state(commit)).toMatchObject({ hintsShown: 1, layerCleared: false });
    expect(wonder.status()).toBeNull();
    expect(wonder.clues()).toEqual([`Clue 1: ${WONDER.hints[0]}`]);
    expect(wonder.lineIds()).toEqual(["card.read", "card.hint.0"]);
  });

  it("close with a clue left: says so, beside the newly opened clue", () => {
    const wonder = mount("wonder");
    wonder.boot();
    const commit = wonder.guess("so it would be easier to carry", "close");
    expect(commit?.event).toMatchObject({ mode: "explore", outcome: "close", hintsUsed: 1 });
    expect(commit?.event.parentSummary).toBe("Wonder (Origami in Space): close, opened clue 1.");
    expect(state(commit).hintsShown).toBe(1);
    expect(wonder.status()).toBe("You're close.");
    expect(wonder.clues()).toEqual([`Clue 1: ${WONDER.hints[0]}`]);
  });

  it("hint: thanks the thinking, asks the question again, and does not use up a clue", () => {
    const wonder = mount("wonder");
    wonder.boot();
    wonder.guess("it is shiny", "not_yet"); // clue 1 is now showing
    const commit = wonder.guess("the mirror is much wider than the nose cone", "hint");

    expect(commit?.event).toMatchObject({ mode: "explore", outcome: "hint", hintsUsed: 1 });
    expect(commit?.event.parentSummary).toBe("Wonder (Origami in Space): answered clue 1 on the way to the question.");
    expect(state(commit)).toMatchObject({ hintsShown: 1, layerCleared: false });
    expect(wonder.status()).toBe(`Good thinking. Now, the question: ${WONDER.question}`);
    expect(wonder.clues()).toEqual([`Clue 1: ${WONDER.hints[0]}`]);
    expect(wonder.inputEnabled()).toBe(true);

    // Answering the clue again and again never burns the second clue.
    wonder.guess("it would not fit", "hint");
    wonder.guess("way too wide", "hint");
    expect(wonder.clues()).toHaveLength(1);
    expect(state(wonder.commits().at(-1)).hintsShown).toBe(1);
  });

  it("hint with no clue showing: there was no clue to answer, so it is treated as not_yet", () => {
    const wonder = mount("wonder");
    wonder.boot();
    const commit = wonder.guess("rain", "hint");
    expect(commit?.event).toMatchObject({ outcome: "miss", hintsUsed: 1 });
    expect(wonder.status()).toBeNull();
    expect(wonder.clues()).toHaveLength(1);
  });

  it("close or not_yet with every clue used: hands the question to a person", () => {
    for (const lastVerdict of ["close", "not_yet"] as const) {
      const wonder = mount("wonder");
      wonder.boot();
      wonder.guess("guess one", "not_yet");
      wonder.guess("guess two", "close");
      expect(wonder.clues()).toHaveLength(WONDER.hints.length);

      const commit = wonder.guess("guess three", lastVerdict);
      expect(commit?.event, lastVerdict).toMatchObject({ mode: "explore", outcome: "handoff", hintsUsed: 2 });
      expect(commit?.event.parentSummary).toBe("Wonder (Origami in Space): handed off to parent.");
      expect(state(commit)).toMatchObject({ layerCleared: true, hintsShown: 2 });
      expect(wonder.status()).toBe(`This one is for a person: ${WONDER.handoff}`);
      expect(wonder.inputEnabled()).toBe(false);
      // Once the layer is cleared, a further answer is not judged.
      wonder.answer("one more");
      expect(wonder.judges()).toHaveLength(3);
    }
  });

  it("right on the last clue still counts, and a hint verdict there keeps the question open", () => {
    const wonder = mount("wonder");
    wonder.boot();
    wonder.guess("guess one", "not_yet");
    wonder.guess("guess two", "not_yet");
    const thinking = wonder.guess("it climbs back up", "hint");
    expect(thinking?.event.outcome).toBe("hint");
    expect(state(thinking).layerCleared).toBe(false);
    const commit = wonder.guess("it folds to fit the rocket", "right");
    expect(commit?.event).toMatchObject({ outcome: "right", hintsUsed: 2 });
  });

  it("times a turn from the question being shown to the child's answer, not to the judge's reply", () => {
    const wonder = mount("wonder");
    wonder.boot();

    // A quick guess, and a judge that takes 1.4 seconds over it: the child still took 0.5 seconds.
    wonder.wait(500);
    wonder.answer("gold");
    wonder.wait(1_400);
    expect(wonder.verdict("not_yet")?.event.durationMs).toBe(500);

    // The next turn is timed from that verdict (the clue being shown), again up to the answer.
    wonder.wait(9_000);
    wonder.answer("so it can fold to fit the rocket");
    wonder.wait(2_900);
    expect(wonder.verdict("right")?.event.durationMs).toBe(9_000);

    // An answer that is not a guess restarts the clock without saving a turn.
    const story = mount("story");
    story.boot();
    story.wait(4_000);
    story.guess("idk", "not_a_guess");
    story.wait(700);
    story.answer("pebbles");
    story.wait(1_000);
    expect(story.verdict("right")?.event.durationMs).toBe(700);
  });

  it("never scolds: no line a child can be shown for a verdict says wrong, incorrect or not yet", () => {
    const shown: string[] = [];
    for (const verdicts of [
      ["not_a_guess", "not_yet", "close", "close"],
      ["hint", "not_yet", "hint", "not_yet", "not_yet"],
      ["close", "hint", "right"],
    ] as JudgeVerdict[][]) {
      const wonder = mount("wonder");
      wonder.boot();
      for (const verdict of verdicts) {
        wonder.guess("an answer", verdict);
        const status = wonder.status();
        if (status) shown.push(status);
      }
    }
    expect(new Set(shown).size).toBeGreaterThanOrEqual(5);
    for (const line of shown) {
      expect(line).not.toMatch(/\b(wrong|incorrect|not yet|no,|bad|fail|smart|clever|brilliant|genius)\b/i);
    }
  });

  it("logs every Wonder Wall Inquiry turn as explore, on all five tiles, and resumes from a saved state", () => {
    for (const id of ["look", "wonder", "listen", "world", "story"] as const) {
      const tile = mount(id);
      tile.boot();
      const answered = tile.guess("an answer", "right");
      expect(answered?.event.mode, id).toBe("explore");
      expect(answered?.event.skillKeys, id).toEqual(INQUIRY_UNITS[id].skillKeys);

      // "Go deeper" is a tap that moves on.
      tile.choices()[0].onclick?.();
      const deeper = tile.commits().at(-1)!;
      expect(deeper.event).toMatchObject({ mode: "explore", outcome: "info", durationMs: 0, inputMode: "tap" });
      expect(deeper.expectedRevision).toBe(1);
      expect(state(deeper)).toMatchObject({ layerIndex: 1, hintsShown: 0, layerCleared: false });
    }

    const resumed = mount("story");
    resumed.boot({ inRelated: false, layerIndex: 1, hintsShown: 1, layerCleared: false, branchedCount: 0 }, 6);
    expect(resumed.clues()).toEqual([`Clue 1: ${INQUIRY_UNITS.story.layers[1].hints[0]}`]);
    resumed.answer("he needed more pebbles");
    expect(resumed.judges()[0]).toMatchObject({ prompt: INQUIRY_UNITS.story.layers[1].question, hintsShown: [INQUIRY_UNITS.story.layers[1].hints[0]] });
    expect(resumed.verdict("right")?.expectedRevision).toBe(6);
  });

  it("leaves Boat as practice, judged by its own arithmetic and never by the answer judge", () => {
    const boat = mount("boat");
    boat.boot();
    boat.answer("16"); // 4 crates of Woven Rope at $4
    expect(boat.judges()).toHaveLength(0);
    const commit = boat.commits()[0];
    expect(commit.event).toMatchObject({ mode: "practice", outcome: "right", skillKeys: ["math.times-3-4"] });
    expect(turnCommitProblem(commit)).toBeNull();

    for (const c of WALL_CARTRIDGES) {
      expect(c.srcDoc, c.id).not.toContain('mode: "teach"');
      expect(c.srcDoc, c.id).toContain(c.id === "boat" ? 'mode: "practice"' : 'mode: "explore"');
    }
  });
});

describe("a unit assigned from the Commons", () => {
  const unit = CATALOG_UNITS.find((u) => u.payload.unitId === "wonder-two-hulls")!.payload;
  const assignment = { ...unit, assignmentId: "a-1", lowerDoorstep: false };
  const shown = (tile: ReturnType<typeof mount>) => tile.lines()[0].text;
  const card = (phrases: string[], question: string) => `${phrases.join(" ")} ${question}`;

  it("teaches the assigned unit in place of the built-in one: its words, its judge, its skills", () => {
    const wonder = mount("wonder");
    wonder.boot({}, 0, { assignment });
    const layer = unit.layers[0];
    expect(shown(wonder)).toBe(card(layer.phrases, layer.question));
    expect(wonder.lines()[0].phrases).toEqual([...layer.phrases, layer.question]);

    wonder.answer("it makes it wider");
    expect(wonder.judges()[0]).toMatchObject({ prompt: layer.question, acceptedAnswers: layer.accepted, rubric: layer.rubric, cardText: layer.phrases.join(" ") });
    const commit = wonder.verdict("right");
    expect(commit?.event.skillKeys).toEqual(["science.engineering.stability"]);
    expect(state(commit)).toMatchObject({ unitId: "wonder-two-hulls", layerIndex: 0, layerCleared: true });
  });

  it("teaches every unit in the catalog", () => {
    for (const entry of CATALOG_UNITS) {
      const tile = mount(entry.cartridgeId);
      tile.boot({}, 0, { assignment: { ...entry.payload, assignmentId: "a", lowerDoorstep: false } });
      for (const [i, layer] of entry.payload.layers.entries()) {
        expect(shown(tile), `${entry.payload.unitId} layer ${i + 1}`).toBe(card(layer.phrases, layer.question));
        tile.guess("an answer", "right");
        if (i < entry.payload.layers.length - 1) tile.choices()[0].onclick?.();
      }
    }
  });

  it("picks up the same unit where it was left, and starts a new unit afresh", () => {
    const left = { unitId: "wonder-two-hulls", inRelated: false, layerIndex: 1, hintsShown: 1, layerCleared: false, branchedCount: 0 };
    const same = mount("wonder");
    same.boot(left, 4, { assignment });
    expect(shown(same)).toBe(card(unit.layers[1].phrases, unit.layers[1].question));
    expect(same.clues()).toEqual([`Clue 1: ${unit.layers[1].hints[0]}`]);

    const other = CATALOG_UNITS.find((u) => u.payload.unitId === "wonder-jwst-gold-mirror")!.payload;
    const next = mount("wonder");
    next.boot(left, 4, { assignment: { ...other, assignmentId: "a-2", lowerDoorstep: false } });
    expect(shown(next)).toBe(card(other.layers[0].phrases, other.layers[0].question));
    expect(next.clues()).toEqual([]);
    expect(next.guess("it folds", "right")?.expectedRevision).toBe(4); // the save carries on from its revision
  });

  it("starts afresh rather than break on a save that no longer fits the unit", () => {
    for (const saved of [{ layerIndex: 9 }, { layerIndex: -1 }, { layerIndex: 0, inRelated: true }, { layerIndex: 0.5 }, { layerIndex: "1" }]) {
      const tile = mount("wonder");
      tile.boot({ unitId: "wonder-two-hulls", hintsShown: 0, layerCleared: false, ...saved }, 2, { assignment });
      expect(shown(tile), JSON.stringify(saved)).toBe(card(unit.layers[0].phrases, unit.layers[0].question));
    }
  });

  it("opens a tile the child has been skipping with its shorter first passage, and says nothing about it", () => {
    const lowered = mount("wonder");
    lowered.boot({}, 0, { assignment: { ...assignment, lowerDoorstep: true } });
    expect(shown(lowered)).toBe(card(unit.doorstepPhrases!, unit.layers[0].question));
    expect(lowered.status()).toBeNull();
    lowered.answer("it balances");
    expect(lowered.judges()[0].cardText).toBe(unit.doorstepPhrases!.join(" "));
    lowered.verdict("right");
    lowered.choices()[0].onclick?.();
    expect(shown(lowered)).toBe(card(unit.layers[1].phrases, unit.layers[1].question));

    // A unit with no shorter opening starts at Layer 1 as usual.
    const plain = mount("wonder");
    plain.boot({}, 0, { assignment: { ...assignment, doorstepPhrases: undefined, lowerDoorstep: true } });
    expect(shown(plain)).toBe(card(unit.layers[0].phrases, unit.layers[0].question));
  });

  it("shows the built-in card, as before, with no assignment or one it cannot teach", () => {
    const builtIn = card(WONDER.phrases, WONDER.question);
    for (const given of [null, undefined, {}, { unitId: "x" }, { unitId: "x", layers: [] }, { ...assignment, layers: [{ title: "no question" }] }, "text"]) {
      const tile = mount("wonder");
      tile.boot({}, 0, { assignment: given });
      expect(shown(tile), JSON.stringify(given)).toBe(builtIn);
    }
  });

  it("writes a unit's words as text, never as HTML", () => {
    const tile = mount("listen");
    const nasty = '<img src=x onerror="alert(1)">';
    const base = CATALOG_UNITS.find((u) => u.payload.unitId === "listen-four-notes")!.payload;
    tile.boot({}, 0, { assignment: { ...base, assignmentId: "a", lowerDoorstep: false, vocabNotes: [{ word: nasty, note: "n" }] } });
    const bars = tile.children("vocab-slot");
    const chips = bars.flatMap((bar) => bar.children);
    expect(chips.map((chip) => chip.textContent)).toContain(nasty);
    expect([...bars, ...chips].every((made) => made.innerHTML === "")).toBe(true);
  });
});

describe("Boat's goods come from the family's settings", () => {
  const FIVES_AND_SIXES = { goods: [{ id: "jars", price: 5, maxCrates: 9 }, { id: "salt", price: 6, maxCrates: 9 }], skillKeys: ["math.times-5-6"] };

  it("trades the 5s and 6s when asked, and the arithmetic, the skill and the money follow", () => {
    const boat = mount("boat");
    boat.boot({}, 0, { settings: FIVES_AND_SIXES });
    expect(boat.lines()[0].text).toBe("Buy 4 crates of Sea Salt at $6 each. Tell the trader what you owe.");
    boat.answer("twenty four");
    const commit = boat.commits()[0];
    expect(commit.event).toMatchObject({ mode: "practice", outcome: "right", skillKeys: ["math.times-5-6"], telemetry: { price: 6 } });
    const after = commit.nextState as { money: number };
    expect(after.money).toBe(54 - 24 + 4 * 7); // enough to start with for nine crates at $6, then sold at a dollar over
    expect(turnCommitProblem(commit)).toBeNull();
  });

  it("follows an assignment's goods before the settings, and keeps the 3s and 4s when neither names any", () => {
    const assigned = mount("boat");
    assigned.boot({}, 0, { settings: FIVES_AND_SIXES, assignment: { assignmentId: "a", lowerDoorstep: false, goods: [{ id: "timber", price: 7 }] } });
    expect(assigned.lines()[0].text).toBe("Buy 4 crates of Cedar Timber at $7 each. Tell the trader what you owe.");

    for (const settings of [{}, { goods: [] }, { goods: "x" }, { goods: [{ id: "gold", price: 5 }, { id: "rope", price: 500 }, null] }]) {
      const usual = mount("boat");
      usual.boot({}, 0, { settings, assignment: { assignmentId: "a", lowerDoorstep: false } });
      expect(usual.lines()[0].text, JSON.stringify(settings)).toBe("Buy 4 crates of Woven Rope at $4 each. Tell the trader what you owe.");
    }
  });

  it("keeps the child's money when the goods change, and puts the trade back in range", () => {
    const boat = mount("boat");
    boat.boot({ money: 80, selectedGood: "rope", crates: 5, countStep: 2, tradesDone: 3 }, 3, { settings: FIVES_AND_SIXES });
    expect(boat.lines()[0].text).toContain("4 crates of Sea Salt at $6");
    boat.answer("24");
    expect((boat.commits()[0].nextState as { money: number }).money).toBe(80 - 24 + 28);
  });

  it("reads a total said in words", () => {
    for (const [said, crates, right] of [["thirty six", 6, true], ["thirty-six dollars", 6, true], ["one hundred", 6, false], ["fifty four", 9, true], ["it is forty two", 7, true]] as const) {
      const boat = mount("boat");
      boat.boot({ money: 100, selectedGood: "salt", crates, countStep: 0, tradesDone: 0 }, 1, { settings: FIVES_AND_SIXES });
      boat.answer(said);
      expect(boat.commits()[0].event.outcome, said).toBe(right ? "right" : "miss");
    }
  });

  it("stocks the same goods on the server as in the Cartridge, and names the tables on the tile", () => {
    expect(boatGoodsFrom(FIVES_AND_SIXES)).toEqual([
      { id: "jars", name: BOAT_SHELF.jars, price: 5, maxCrates: 9 },
      { id: "salt", name: BOAT_SHELF.salt, price: 6, maxCrates: 9 },
    ]);
    expect(boatGoodsFrom({ goods: [{ id: "toString", price: 5 }, { id: "salt", price: 13 }, { id: "salt", price: 1 }, { id: "salt", price: 2.5 }] }).map((g) => g.id)).toEqual(["timber", "rope"]);
    expect(boatTagline(FIVES_AND_SIXES)).toBe("Harbor Market (5s & 6s)");
    expect(boatTagline({})).toBe(WALL_CARTRIDGES.find((c) => c.id === "boat")!.tagline);
  });
});
