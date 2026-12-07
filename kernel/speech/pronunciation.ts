// Speech text normalization, phrase segmentation for synchronized read-along,
// and ʻŌlelo Hawaiʻi IPA pronunciation overrides for Chirp 3 HD.

// Curated broad-IPA lexicon tuned for Chirp 3 HD's en-US phoneme inventory while preserving
// authentic Hawaiian vowel quality, vowel length (kahakō), and glottal stops (ʻokina).
export const HAWAIIAN_IPA_LEXICON: Record<string, string> = {
  "hawaiʻi": "hɑˈwaɪʔi",
  "hawaii": "hɑˈwaɪʔi",
  "ʻōlelo": "ʔoːˈlɛlo",
  "kīlauea": "ˌkiːlaʊˈɛɑ",
  "pāhoehoe": "pɑːˌhoɛˈhoɛ",
  "ʻaʻā": "ʔɑˈʔɑː",
  "kalo": "ˈkɑlo",
  "ʻuala": "ʔuˈɑlɑ",
  "kawaihae": "kɑˈwaɪhaɛ",
  "kapoho": "kɑˈpoho",
  "mauna": "ˈmaʊnɑ",
  "loa": "ˈloɑ",
  "hilo": "ˈhilo",
  "lā": "lɑː",
  "kūʻokoʻa": "kuːʔoˈkoɑ",
};

const KAHAKO_OR_OKINA = /[ʻʼ‘’āēīōūĀĒĪŌŪ]/u;

// Rule-based fallback converter for any Hawaiian word containing ʻokina or kahakō not yet in the curated table.
export function hawaiianWordToIpa(word: string): string {
  const lower = word.toLowerCase().replace(/[ʼ‘’]/gu, "ʻ");
  if (HAWAIIAN_IPA_LEXICON[lower]) return HAWAIIAN_IPA_LEXICON[lower];

  let out = "";
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    const next = lower[i + 1] ?? "";
    const pair = ch + next;
    if (pair === "ai") { out += "aɪ"; i++; continue; }
    if (pair === "ae") { out += "aɛ"; i++; continue; }
    if (pair === "ao" || pair === "au") { out += "aʊ"; i++; continue; }
    if (pair === "ei") { out += "eɪ"; i++; continue; }
    if (pair === "oi") { out += "ɔɪ"; i++; continue; }
    if (pair === "ou") { out += "oʊ"; i++; continue; }
    switch (ch) {
      case "ʻ": out += "ʔ"; break;
      case "ā": out += "ɑː"; break;
      case "ē": out += "eː"; break;
      case "ī": out += "iː"; break;
      case "ō": out += "oː"; break;
      case "ū": out += "uː"; break;
      case "a": out += "ɑ"; break;
      case "e": out += "ɛ"; break;
      case "i": out += "i"; break;
      case "o": out += "o"; break;
      case "u": out += "u"; break;
      default: out += ch; break;
    }
  }
  return out;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Preserves Quark v1's number rule: strip commas inside numbers (3,400 -> 3400) so TTS never pauses mid-number.
export function normalizeForVoice(text: string): string {
  return text.replace(/(\d),(\d{3})\b/g, "$1$2").replace(/\s+/g, " ").trim();
}

// Converts plain text into SSML with inline <phoneme alphabet="ipa"> tags for ʻŌlelo Hawaiʻi vocabulary.
export function toSsmlWithHawaiianIpa(rawText: string): { ssml: string; replacements: { word: string; ipa: string }[] } {
  const normalized = normalizeForVoice(rawText);
  const replacements: { word: string; ipa: string }[] = [];

  // Tokenize preserving Hawaiian letters and ʻokina inside words.
  const tokenRegex = /([\p{L}ʻʼ‘’]+)/gu;
  let lastIndex = 0;
  let ssmlBody = "";
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    ssmlBody += escapeXml(normalized.slice(lastIndex, match.index));
    const word = match[1];
    const canonical = word.toLowerCase().replace(/[ʼ‘’]/gu, "ʻ");
    const knownIpa = HAWAIIAN_IPA_LEXICON[canonical];
    const ipa = knownIpa ?? (KAHAKO_OR_OKINA.test(word) ? hawaiianWordToIpa(word) : null);

    if (ipa) {
      replacements.push({ word, ipa });
      ssmlBody += `<phoneme alphabet="ipa" ph="${escapeXml(ipa)}">${escapeXml(word)}</phoneme>`;
    } else {
      ssmlBody += escapeXml(word);
    }
    lastIndex = tokenRegex.lastIndex;
  }
  ssmlBody += escapeXml(normalized.slice(lastIndex));

  return {
    ssml: `<speak>${ssmlBody}</speak>`,
    replacements,
  };
}

// Splits a readable block into sentence-level phrases so Read-Along highlights cleanly on screen.
export function splitIntoPhrases(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
  return (parts ?? [cleaned]).map((p) => p.trim()).filter(Boolean);
}
