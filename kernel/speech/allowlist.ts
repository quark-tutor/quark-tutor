import { BOAT_LIMITS, BOAT_SHELF, collectWallSpeakableLines } from "@/cartridges/wall-cartridges";
import { splitIntoPhrases } from "./pronunciation";

// Automatically derives the server-side speakable sentence allowlist from registered Cartridges + lab test lines.
// Preserves Quark's rule that `/api/speech/say` never synthesizes arbitrary unapproved strings.
//
// This list is built into the site and needs no database. The sentences of approved Commons units
// (kernel/speech/commons-allowlist.ts) are handed in beside it as `alsoAllowed`.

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

// Any trade a family's settings can make: a good from Boat's shelf, with a price and a crate count
// inside Boat's limits.
const BOAT_GOOD_NAMES = Object.values(BOAT_SHELF).join("|");
const BOAT_TRADE = new RegExp(`^Buy (\\d{1,2}) crates of (?:${BOAT_GOOD_NAMES}) at \\$(\\d{1,2}) each\\.$`);
const inBoatLimits = (n: string) => Number(n) >= BOAT_LIMITS.min && Number(n) <= BOAT_LIMITS.max;

function isBoatSentence(sentence: string): boolean {
  if (sentence === "Tell the trader what you owe.") return true;
  const trade = BOAT_TRADE.exec(sentence);
  return trade !== null && inBoatLimits(trade[1]) && inBoatLimits(trade[2]);
}

const NONE: ReadonlySet<string> = new Set();

export function isSpeakableSentence(sentence: string, alsoAllowed: ReadonlySet<string> = NONE): boolean {
  const trimmed = sentence.trim();
  return ALLOWED_EXACT_SENTENCES.has(trimmed) || isBoatSentence(trimmed) || alsoAllowed.has(trimmed);
}

export function isSpeakableText(text: string, alsoAllowed: ReadonlySet<string> = NONE): boolean {
  const phrases = splitIntoPhrases(text);
  return phrases.length > 0 && phrases.every((p) => isSpeakableSentence(p, alsoAllowed));
}

export function allowedPhrasesOfLine(lineText: string): string[] {
  return splitIntoPhrases(lineText).filter((p) => isSpeakableSentence(p));
}
