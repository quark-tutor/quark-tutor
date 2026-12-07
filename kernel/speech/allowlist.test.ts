import { describe, expect, it } from "vitest";
import { WALL_CARTRIDGES } from "@/cartridges/wall-cartridges";
import { allowedPhrasesOfLine, isSpeakableSentence, isSpeakableText } from "./allowlist";

describe("Kernel TTS phrase allowlist across all 6 Wonder Wall Cartridges", () => {
  it("accepts every layer and clue of Look, Wonder, Listen, World, Story, and Boat, and rejects arbitrary strings", () => {
    for (const c of WALL_CARTRIDGES) {
      if (!c.unit) continue;
      for (const layer of [...c.unit.layers, ...(c.unit.relatedUnit?.layers ?? [])]) {
        const line = `${layer.phrases.join(" ")} ${layer.question}`;
        expect(isSpeakableText(line)).toBe(true);
        for (const hint of layer.hints) {
          expect(isSpeakableText(hint)).toBe(true);
        }
      }
    }

    const boatLine =
      "You have $24. Rumor from Hilo: ʻuala sells for $5 a crate tomorrow. Buy 4 crates of ʻUala (Sweet Potatoes) at $4 each. What do you owe the trader?";
    expect(allowedPhrasesOfLine(boatLine)).toHaveLength(4);
    expect(isSpeakableText(boatLine)).toBe(true);

    expect(isSpeakableSentence("Read this arbitrary unapproved sentence aloud.")).toBe(false);
  });
});
