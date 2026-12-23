import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { isCartridgeMessage, turnCommitProblem, type CartridgeToKernelMessage, type JudgeVerdict } from "@/kernel/bridge/protocol";
import { INQUIRY_UNITS, WALL_CARTRIDGES, type WallCartridgeSpec } from "./wall-cartridges";

// Runs a Cartridge's own embedded script, as the browser would, against a small stand-in page,
// and plays the Kernel's side of the wire: boot, an answer, a verdict, an acknowledgement.

type Posted = CartridgeToKernelMessage;
type Judge = Extract<Posted, { type: "cartridge:judge" }>["payload"];
type Commit = Extract<Posted, { type: "cartridge:commitTurn" }>["payload"];
type InquiryState = { inRelated: boolean; layerIndex: number; hintsShown: number; layerCleared: boolean; branchedCount: number };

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
    boot(state: Partial<InquiryState> = {}, at = 0) {
      revision = at;
      send({ type: "kernel:boot", payload: { revision: at, state, mediaOrigin: "https://quarktutor.org" } });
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
