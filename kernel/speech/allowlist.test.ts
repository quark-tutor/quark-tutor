import { describe, expect, it } from "vitest";
import { collectWallSpeakableLines, formatBoatTradePrompt } from "@/cartridges/wall-cartridges";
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
});
