import { describe, expect, it } from "vitest";
import { judgeByWordRule } from "@/kernel/bridge/protocol";
import { JUDGE_LIMITS } from "@/kernel/judge/prompt";
import { unitsClash } from "@/kernel/planner/wall-composer";
import { splitIntoPhrases, toSsmlWithHawaiianIpa } from "@/kernel/speech/pronunciation";
import { CATALOG_CARTRIDGES, CATALOG_SKILLS, CATALOG_UNITS, catalogUnitRows } from "./wall-catalog";
import { collectUnitSpeakableLines, INQUIRY_UNITS, inquiryUnitProblem, WALL_CARTRIDGES } from "./wall-cartridges";

const layersOf = (unit: (typeof CATALOG_UNITS)[number]) => [...unit.payload.layers, ...(unit.payload.relatedUnit?.layers ?? [])];
const showcaseIds = new Set(Object.values(INQUIRY_UNITS).map((unit) => unit.unitId));
const added = CATALOG_UNITS.filter((unit) => !showcaseIds.has(unit.payload.unitId));

describe("the Commons catalog", () => {
  it("holds the six Cartridges, approved, and at least two units for each Inquiry Cartridge", () => {
    expect(CATALOG_CARTRIDGES.map((c) => c.id)).toEqual(WALL_CARTRIDGES.map((c) => c.id));
    for (const cartridge of CATALOG_CARTRIDGES) {
      expect(cartridge.status).toBe("approved");
      expect(cartridge.kind).toBe(cartridge.id === "boat" ? "practice" : "exploration");
      if (cartridge.id !== "boat") expect(CATALOG_UNITS.filter((u) => u.cartridgeId === cartridge.id).length, cartridge.id).toBeGreaterThanOrEqual(2);
    }
    expect(CATALOG_CARTRIDGES.find((c) => c.id === "boat")).toMatchObject({ domains: ["math"], skill_keys: ["math.times-3-4", "math.times-5-6"] });
    expect(CATALOG_UNITS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(CATALOG_UNITS.map((u) => u.lens)).size).toBeGreaterThanOrEqual(4);
  });

  it("names only skills that are in the catalog, and gives every row and unit its own id", () => {
    const skills = new Set(CATALOG_SKILLS.map((s) => s.key));
    for (const key of [...CATALOG_CARTRIDGES.flatMap((c) => c.skill_keys), ...CATALOG_UNITS.flatMap((u) => u.payload.skillKeys)]) expect(skills.has(key), key).toBe(true);
    const rows = catalogUnitRows();
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(new Set(rows.map((r) => r.payload.unitId)).size).toBe(rows.length);
    expect(rows.every((r) => r.approved && r.values_points.length === 0 && /^[0-9a-f-]{36}$/.test(r.id))).toBe(true);
    expect(catalogUnitRows().map((r) => r.id)).toEqual(rows.map((r) => r.id));
  });

  it("holds one pair of units in different Cartridges that share a subject, so they are never in one week", () => {
    const subjects = CATALOG_UNITS.map((u) => ({ cartridge: u.cartridgeId, unitId: u.payload.unitId, subjectKey: u.payload.subjectKey, subjectTags: u.subjectTags }));
    const pairs = subjects.flatMap((a, i) => subjects.slice(i + 1).filter((b) => a.cartridge !== b.cartridge && unitsClash(a, b)).map((b) => [a.unitId, b.unitId]));
    expect(pairs).toEqual([["wonder-two-hulls", "world-hokulea-wayfinding"]]);
  });

  it("gives every unit a payload a card can teach, inside the judge's limits, with no picture from another site", () => {
    for (const unit of CATALOG_UNITS) {
      const name = unit.payload.unitId;
      expect(inquiryUnitProblem(unit.payload), name).toBeNull();
      expect(unit.payload.tagline, name).toBeTruthy();
      if (unit.payload.relatedUnit) expect(unit.payload.relatedUnit.subjectTags?.length, name).toBeGreaterThan(0);
      for (const layer of layersOf(unit)) {
        expect(layer.rubric, `${name}: ${layer.title}`).toBeTruthy();
        expect(layer.rubric!.length).toBeLessThanOrEqual(JUDGE_LIMITS.rubric);
        expect(layer.question.length).toBeLessThanOrEqual(JUDGE_LIMITS.prompt);
        expect(layer.phrases.join(" ").length).toBeLessThanOrEqual(JUDGE_LIMITS.cardText);
        expect(layer.accepted.length).toBeLessThanOrEqual(JUDGE_LIMITS.accepted);
        expect(layer.hints.length).toBe(2);
      }
      expect(JSON.stringify(unit.payload)).not.toMatch(/https?:\/\//);
    }
  });

  it("is spoken sentence by sentence, with Hawaiian sounds for Hawaiian words and no others", () => {
    const hawaiian = new Set<string>();
    for (const unit of added) {
      for (const phrases of [...layersOf(unit).map((l) => [...l.phrases, l.question]), ...(unit.payload.doorstepPhrases ? [unit.payload.doorstepPhrases] : [])]) {
        expect(splitIntoPhrases(phrases.join(" ")), unit.payload.unitId).toEqual(phrases);
      }
      for (const line of collectUnitSpeakableLines(unit.cartridgeId, unit.cartridgeId, unit.payload)) {
        for (const { word } of toSsmlWithHawaiianIpa(line.text).replacements) hawaiian.add(word);
      }
    }
    expect([...hawaiian].sort()).toEqual(["Hawaiʻi", "Hōkūleʻa", "waʻa"].sort());
  });

  it("uses effort words, never brilliance words, and never scolds", () => {
    for (const unit of added) {
      const words = JSON.stringify([layersOf(unit).map(({ rubric: _rubric, accepted: _accepted, ...shown }) => shown), unit.payload.vocabNotes ?? []]);
      expect(words, unit.payload.unitId).not.toMatch(/\b(smart|clever|genius|brilliant|gifted|stupid|dumb|wrong|incorrect)\b/i);
    }
  });

  it("judges plain answers to the new units sensibly by the word rule, which stands in when no model can be reached", () => {
    const layer = (unitId: string, index: number) => added.find((u) => u.payload.unitId === unitId)!.payload.layers[index];
    const cases: Array<[string, number, string[], string[]]> = [
      ["look-athens-two-hands", 0, ["plato means ideas in heaven and aristotle means the real world", "Aristotle says study things you can touch"], ["two guys in robes", "one points up"]],
      ["look-athens-two-hands", 1, ["they were both right", "you can respect someone you disagree with"], ["there was no space in the corner"]],
      ["wonder-two-hulls", 0, ["it makes it wider", "it balances like when you stand with your feet apart"], ["because they are pretty", "two is stronger"]],
      ["wonder-two-hulls", 1, ["it goes faster", "it is lighter"], ["it does not tip"]],
      ["listen-four-notes", 0, ["it goes down", "lower"], ["higher", "it goes up"]],
      ["listen-four-notes", 1, ["the rhythm", "three quick ones and one long"], ["how loud it is"]],
      ["world-hokulea-wayfinding", 0, ["it shows him the direction", "it always comes up in the same place"], ["it was very bright", "stars are pretty"]],
      ["world-hokulea-wayfinding", 1, ["they would hit a different side of the boat", "it would rock differently"], ["the waves would be big"]],
      ["story-aesop-tortoise-hare", 0, ["the tortoise because he kept going"], ["the hare because he is fast"]],
      ["story-aesop-tortoise-hare", 1, ["he thought he already won", "that the tortoise was too slow"], ["he was tired"]],
    ];
    const wrong: string[] = [];
    for (const [unitId, index, right, notYet] of cases) {
      for (const answer of right) if (judgeByWordRule(layer(unitId, index).accepted, answer) !== "right") wrong.push(`${unitId} ${index + 1}: should pass: ${answer}`);
      for (const answer of notYet) if (judgeByWordRule(layer(unitId, index).accepted, answer) === "right") wrong.push(`${unitId} ${index + 1}: should not pass: ${answer}`);
    }
    expect(wrong).toEqual([]);
  });
});
