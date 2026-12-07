import { WALL_CARTRIDGES } from "@/cartridges/wall-cartridges";
import { splitIntoPhrases } from "./pronunciation";

// Automatically derives the server-side speakable sentence allowlist from registered Cartridges + showcase lines.
// Preserves Quark's rule that `/api/speech/say` never synthesizes arbitrary unapproved strings.

function collectUnitSentences(): Set<string> {
  const set = new Set<string>([
    "On Hawaiʻi Island, smooth pāhoehoe and rough ʻaʻā flow down from Kīlauea toward Kapoho.",
    "At Kawaihae dock, the canoe carries kalo and ʻuala for Lā Kūʻokoʻa.",
  ]);

  for (const c of WALL_CARTRIDGES) {
    if (!c.unit) continue;
    const allLayers = [...c.unit.layers, ...(c.unit.relatedUnit?.layers ?? [])];
    for (const layer of allLayers) {
      const fullLine = `${layer.phrases.join(" ")} ${layer.question}`;
      for (const p of splitIntoPhrases(fullLine)) set.add(p);
      for (const h of layer.hints) {
        for (const p of splitIntoPhrases(h)) set.add(p);
      }
    }
  }
  return set;
}

const ALLOWED_EXACT_SENTENCES = collectUnitSentences();

const SAFE_BOAT_TEMPLATE =
  /^(You have \$\d+\.|Rumor from Hilo: ʻuala sells for \$5 a crate tomorrow\.|Buy \d+ crates of (Kalo \(Taro\)|ʻUala \(Sweet Potatoes\)) at \$\d+ each\.|What do you owe the trader\?)$/;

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
