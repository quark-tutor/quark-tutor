import { describe, expect, it } from "vitest";
import { BOAT_SHELF, collectWallSpeakableLines, formatBoatTradePrompt } from "@/cartridges/wall-cartridges";
import { allowedPhrasesOfLine, isSpeakableSentence, isSpeakableText } from "./allowlist";

describe("Kernel TTS phrase allowlist across all 6 Wonder Wall Cartridges", () => {
  it("accepts every layer, clue, and Boat trade prompt across Look, Wonder, Listen, World, Story, and Boat, and rejects arbitrary strings", () => {
    const speakable = collectWallSpeakableLines();
    expect(speakable.length).toBe(42);

    for (const entry of speakable) {
      expect(isSpeakableText(entry.text)).toBe(true);
    }

    const boatLine = formatBoatTradePrompt("Woven Rope", 4, 4);
    expect(allowedPhrasesOfLine(boatLine)).toHaveLength(2);
    expect(isSpeakableText(boatLine)).toBe(true);

    expect(isSpeakableSentence("Read this arbitrary unapproved sentence aloud.")).toBe(false);
  });

  it("accepts any trade a family's settings can make, and no other", () => {
    for (const good of Object.values(BOAT_SHELF)) {
      expect(isSpeakableText(formatBoatTradePrompt(good, 9, 6)), good).toBe(true);
      expect(isSpeakableText(formatBoatTradePrompt(good, 12, 12)), good).toBe(true);
    }
    for (const [good, crates, price] of [["Gold Bars", 4, 4], ["Woven Rope", 13, 4], ["Woven Rope", 1, 4], ["Woven Rope", 4, 99], ["Woven Rope", 4, 0]] as const) {
      expect(isSpeakableText(formatBoatTradePrompt(good, crates, price)), `${good} ${crates} ${price}`).toBe(false);
    }
  });

  it("accepts a sentence of an approved Commons unit only when it is handed that set, and only whole sentences", () => {
    const line = "A new unit says this. Is it so?";
    const commons = new Set(["A new unit says this.", "Is it so?"]);
    expect(isSpeakableText(line)).toBe(false);
    expect(isSpeakableText(line, commons)).toBe(true);
    expect(isSpeakableText(`${line} And one more thing.`, commons)).toBe(false);
    expect(isSpeakableText("A new unit says", commons)).toBe(false);
    expect(isSpeakableText("", commons)).toBe(false);
  });
});
