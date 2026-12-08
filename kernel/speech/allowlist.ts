import { BOAT_GOODS, collectWallSpeakableLines } from "@/cartridges/wall-cartridges";
import { splitIntoPhrases } from "./pronunciation";

// Automatically derives the server-side speakable sentence allowlist from registered Cartridges + lab test lines.
// Preserves Quark's rule that `/api/speech/say` never synthesizes arbitrary unapproved strings.

function collectUnitSentences(): Set<string> {
  // Two lab-only Hawaiian IPA test phrases kept for `?lab=1` pronunciation testing.
  const set = new Set<string>([
    "On Hawaiʻi Island, smooth pāhoehoe and rough ʻaʻā flow down from Kīlauea toward Kapoho.",
    "At Kawaihae dock, the canoe carries kalo and ʻuala for Lā Kūʻokoʻa.",
  ]);

  for (const line of collectWallSpeakableLines()) {
    for (const phrase of splitIntoPhrases(line.text)) {
      set.add(phrase);
    }
  }
  return set;
}

const ALLOWED_EXACT_SENTENCES = collectUnitSentences();

const BOAT_GOOD_NAMES = BOAT_GOODS.map((g) => g.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
const SAFE_BOAT_TEMPLATE = new RegExp(
  `^(Buy \\d+ crates of (${BOAT_GOOD_NAMES}) at \\$\\d+ each\\.|Tell the trader what you owe\\.)$`,
);

export function isSpeakableSentence(sentence: string): boolean {
  const trimmed = sentence.trim();
  if (ALLOWED_EXACT_SENTENCES.has(trimmed)) return true;
  if (SAFE_BOAT_TEMPLATE.test(trimmed)) return true;
  return false;
}

export function isSpeakableText(text: string): boolean {
  const phrases = splitIntoPhrases(text);
  return phrases.length > 0 && phrases.every((p) => isSpeakableSentence(p));
}

export function allowedPhrasesOfLine(lineText: string): string[] {
  return splitIntoPhrases(lineText).filter((p) => isSpeakableSentence(p));
}
