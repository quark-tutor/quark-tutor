import { describe, expect, it } from "vitest";
import { cartridgeRefusal, lineupRowFor, subjectsBlackballed, topicMatches, withoutBlackballedBranch, type BlackballRow, type CartridgeRow, type LineupRow } from "./governance";

const ball = (over: Partial<BlackballRow>): BlackballRow => ({ cartridge_id: null, topic: null, point_number: null, ...over });
const row = (over: Partial<LineupRow>): LineupRow => ({ child_id: null, cartridge_id: "look", enabled: true, slots_per_day: 1, settings: {}, ...over });
const look: CartridgeRow = { id: "look", title: "Look", status: "approved", kind: "exploration", domains: ["art"], skill_keys: ["art.visual.perspective"] };
const boat: CartridgeRow = { id: "boat", title: "Boat", status: "approved", kind: "practice", domains: ["math"], skill_keys: ["math.times-3-4"] };

describe("what a family's guardians allow", () => {
  it("matches a blackballed topic by whole words, whatever the case, the punctuation or the accents", () => {
    for (const [topic, tag] of [
      ["hokusai", "Hokusai"],
      ["Ancient Rome", "ancient-rome"],
      ["rome", "ancient-rome"],
      ["Greek philosophy", "greek_philosophy"],
      ["hokulea", "Hōkūleʻa"],
      ["Hōkūleʻa", "history.hokulea-1976-voyage"],
      ["linear perspective", "art.linear-perspective"],
    ]) {
      expect(topicMatches(topic, tag), `${topic} / ${tag}`).toBe(true);
    }
    for (const [topic, tag] of [
      ["war", "warm-water"],
      ["ancient rome", "ancient-greece"],
      ["rome ancient", "ancient-rome"],
      ["  ", "art"],
      ["...", "art"],
    ]) {
      expect(topicMatches(topic, tag), `${topic} / ${tag}`).toBe(false);
    }
  });

  it("stops a unit by a tag, a domain, its subject key or a value point", () => {
    const unit = { subjectTags: ["great-wave"], domains: ["art"], subjectKey: "art.hokusai-great-wave", valuesPoints: [4, 9] };
    expect(subjectsBlackballed([ball({ topic: "great wave" })], unit)).toBe(true);
    expect(subjectsBlackballed([ball({ topic: "ART" })], unit)).toBe(true);
    expect(subjectsBlackballed([ball({ topic: "hokusai" })], unit)).toBe(true);
    expect(subjectsBlackballed([ball({ point_number: 9 })], unit)).toBe(true);
    expect(subjectsBlackballed([ball({ point_number: 5 }), ball({ topic: "music" }), ball({ cartridge_id: "look" })], unit)).toBe(false);
    expect(subjectsBlackballed([], unit)).toBe(false);
  });

  it("lets a child's own lineup row win over the household's, either way", () => {
    const rows = [row({ enabled: false }), row({ child_id: "kid" })];
    expect(lineupRowFor(rows, "look", "kid")?.enabled).toBe(true);
    expect(lineupRowFor(rows, "look", "sibling")?.enabled).toBe(false);
    expect(lineupRowFor(rows, "story", "kid")).toBeNull();
  });

  it("refuses for the first reason that applies, and allows the rest", () => {
    const rules = { lineup: [], blackballs: [], childId: "kid", onByDefault: true };
    expect(cartridgeRefusal(look, rules)).toBeNull();
    expect(cartridgeRefusal(undefined, rules)).toBe("unknown_cartridge");
    expect(cartridgeRefusal({ ...look, status: "dev_only" }, rules)).toBe("cartridge_not_approved");
    expect(cartridgeRefusal(look, { ...rules, lineup: [row({ enabled: false })] })).toBe("cartridge_disabled");
    expect(cartridgeRefusal(look, { ...rules, lineup: [row({ slots_per_day: 0 })] })).toBe("cartridge_disabled");
    expect(cartridgeRefusal(look, { ...rules, onByDefault: false })).toBe("cartridge_disabled");
    expect(cartridgeRefusal(look, { ...rules, onByDefault: false, lineup: [row({})] })).toBeNull();
    expect(cartridgeRefusal(look, { ...rules, blackballs: [ball({ cartridge_id: "look" })] })).toBe("blackballed");
    // Look is judged unit by unit; Boat teaches one thing, so a topic that names it stops it whole.
    expect(cartridgeRefusal(look, { ...rules, blackballs: [ball({ topic: "art" })] })).toBeNull();
    expect(cartridgeRefusal(boat, { ...rules, blackballs: [ball({ topic: "Math" })] })).toBe("blackballed");
  });

  it("takes out a 'More like this' branch that is blackballed, or that does not say what it is about", () => {
    const branch = { unitId: "b", label: "The Great Wave", subjectTags: ["hokusai"], layers: [] };
    const payload = { unitId: "u", relatedUnit: branch };
    expect(withoutBlackballedBranch(payload, [])).toBe(payload);
    expect(withoutBlackballedBranch(payload, [ball({ topic: "Hokusai" })])).toEqual({ unitId: "u" });
    expect(withoutBlackballedBranch({ unitId: "u", relatedUnit: { ...branch, subjectTags: undefined } }, [])).toEqual({ unitId: "u" });
    expect(withoutBlackballedBranch({ unitId: "u" }, [ball({ topic: "Hokusai" })])).toEqual({ unitId: "u" });
  });
});
