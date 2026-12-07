import { describe, expect, it } from "vitest";
import { normalizeForVoice, splitIntoPhrases, toSsmlWithHawaiianIpa } from "./pronunciation";

describe("Speech normalization, phrase segmentation & Hawaiian IPA", () => {
  it("strips commas inside numbers so TTS does not pause mid-number", () => {
    expect(normalizeForVoice("Kīlauea rose 3,400 feet in 1,200 years.")).toBe("Kīlauea rose 3400 feet in 1200 years.");
  });

  it("wraps ʻŌlelo Hawaiʻi vocabulary in IPA <phoneme> tags while leaving English untouched", () => {
    const { ssml, replacements } = toSsmlWithHawaiianIpa("Lava on Hawaiʻi cools into pāhoehoe or ʻaʻā.");
    expect(replacements.map((r) => r.word)).toEqual(["Hawaiʻi", "pāhoehoe", "ʻaʻā"]);
    expect(ssml).toContain('<phoneme alphabet="ipa" ph="pɑːˌhoɛˈhoɛ">pāhoehoe</phoneme>');
    expect(ssml).toContain('<phoneme alphabet="ipa" ph="ʔɑˈʔɑː">ʻaʻā</phoneme>');
    expect(ssml.startsWith("<speak>")).toBe(true);
    expect(ssml.endsWith("</speak>")).toBe(true);
  });

  it("splits text into clean sentence phrases for synchronized read-along", () => {
    const phrases = splitIntoPhrases("First sentence here. Second question? Final line!");
    expect(phrases).toEqual(["First sentence here.", "Second question?", "Final line!"]);
  });
});
