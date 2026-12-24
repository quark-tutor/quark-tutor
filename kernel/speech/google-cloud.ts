import "server-only";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GoogleAuth } from "google-auth-library";
import { normalizeForVoice, toSsmlWithHawaiianIpa } from "./pronunciation";

const SCOPE = "https://www.googleapis.com/auth/cloud-platform";
export const TUTOR_VOICE = "en-US-Chirp3-HD-Sulafat";
export const CHIRP_STT_MODEL = "chirp_3";
export const WALL_AUDIO_DIR = join(process.cwd(), "public", "wall-audio");
export const CACHE_DIR = join(process.cwd(), ".speech-cache");

let cachedAuth: GoogleAuth | undefined;

function readEnvCredential(): { named?: string; json?: string } {
  let named = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  let json = process.env.GOOGLE_CREDENTIALS_JSON?.trim();

  // If .env.local was created after `next dev` started, read it on demand so no server restart is needed.
  if (!named && !json) {
    const envPath = join(process.cwd(), ".env.local");
    if (existsSync(envPath)) {
      const lines = readFileSync(envPath, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
      for (const line of lines) {
        if (line.startsWith("GOOGLE_APPLICATION_CREDENTIALS=")) {
          named = line.slice("GOOGLE_APPLICATION_CREDENTIALS=".length).trim();
        } else if (line.startsWith("GOOGLE_CREDENTIALS_JSON=")) {
          json = line.slice("GOOGLE_CREDENTIALS_JSON=".length).trim();
        }
      }
    }
  }

  if (named && !named.startsWith("{")) {
    named = named.replace(/^["']|["']$/g, "");
  }
  if (!json && named?.startsWith("{")) {
    json = named;
  }
  return { named, json };
}

export function hasGoogleCredentials(): boolean {
  const { named, json } = readEnvCredential();
  return Boolean(named || json);
}

function googleAuth(): GoogleAuth {
  if (cachedAuth) return cachedAuth;
  const { named, json } = readEnvCredential();
  if (json) {
    let credentials: { project_id?: string };
    try {
      credentials = JSON.parse(json) as { project_id?: string };
    } catch {
      throw new Error("GOOGLE_CREDENTIALS_JSON is not valid JSON.");
    }
    cachedAuth = new GoogleAuth({ credentials, projectId: credentials.project_id, scopes: SCOPE });
  } else if (named) {
    cachedAuth = new GoogleAuth({ keyFile: named, scopes: SCOPE });
  } else {
    throw new Error("Google Cloud credentials not configured in .env.local.");
  }
  return cachedAuth;
}

async function postGoogle<T>(url: string, data: unknown): Promise<T> {
  const client = await googleAuth().getClient();
  const res = await client.request<T>({ url, method: "POST", data });
  return res.data;
}

// Content-addressed audio cache key: identical across all children globally because text is nickname-free.
// Clean-English text (zero Hawaiian IPA replacements) uses one canonical hash regardless of the `ipa` flag.
export function speechCacheKey(voice: string, text: string, useHawaiianIpa: boolean): string {
  const normalized = normalizeForVoice(text);
  const effectiveHawaiianIpa = useHawaiianIpa && toSsmlWithHawaiianIpa(normalized).replacements.length > 0;
  const payload = JSON.stringify({ voice, text: normalized, useHawaiianIpa: effectiveHawaiianIpa });
  return createHash("sha256").update(payload).digest("hex");
}

export interface PhraseMp3Result {
  mp3: Uint8Array;
  cacheHit: boolean;
  hash: string;
  replacements: { word: string; ipa: string }[];
  billedChars: number; // characters sent to Google, 0 for a clip already on disk
}

export function readCachedPhraseMp3(
  text: string,
  options: { voice?: string; useHawaiianIpa: boolean },
): PhraseMp3Result | null {
  const voice = options.voice ?? TUTOR_VOICE;
  const hash = speechCacheKey(voice, text, options.useHawaiianIpa);
  const candidates = [join(WALL_AUDIO_DIR, `${hash}.mp3`), join(CACHE_DIR, `${hash}.mp3`)];
  const filePath = candidates.find((candidate) => existsSync(candidate));
  if (!filePath) {
    return null;
  }
  const { replacements } = toSsmlWithHawaiianIpa(text);
  return { mp3: new Uint8Array(readFileSync(filePath)), cacheHit: true, hash, replacements, billedChars: 0 };
}

export async function synthesizePhraseMp3(
  text: string,
  options: { voice?: string; useHawaiianIpa: boolean },
): Promise<PhraseMp3Result> {
  const cached = readCachedPhraseMp3(text, options);
  if (cached) {
    return cached;
  }

  const voice = options.voice ?? TUTOR_VOICE;
  const hash = speechCacheKey(voice, text, options.useHawaiianIpa);
  const filePath = join(CACHE_DIR, `${hash}.mp3`);
  const { ssml, replacements } = toSsmlWithHawaiianIpa(text);

  const languageCode = voice.split("-").slice(0, 2).join("-");
  const input = options.useHawaiianIpa && replacements.length > 0 ? { ssml } : { text: normalizeForVoice(text) };

  const reply = await postGoogle<{ audioContent: string }>("https://texttospeech.googleapis.com/v1/text:synthesize", {
    input,
    voice: { languageCode, name: voice },
    audioConfig: { audioEncoding: "MP3" },
  });

  const bytes = new Uint8Array(Buffer.from(reply.audioContent, "base64"));
  try {
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(filePath, bytes);
  } catch {
    // Ignore disk-cache write failures on read-only serverless filesystems.
  }
  // Google bills every character it is sent, SSML tags included.
  const sent = "ssml" in input ? input.ssml : input.text;
  return { mp3: bytes, cacheHit: false, hash, replacements, billedChars: [...(sent ?? "")].length };
}

// Baseline v1 STT comparison: Google Chirp 3.
// Rule 3 & Rule 7: Never send answer-key phrase hints or child identity.
export async function transcribeGoogleChirp3(pcm16kMono: Uint8Array): Promise<string> {
  const project = await googleAuth().getProjectId();
  type Recognized = { results?: { alternatives?: { transcript?: string }[] }[] };
  const reply = await postGoogle<Recognized>(
    `https://us-speech.googleapis.com/v2/projects/${project}/locations/us/recognizers/_:recognize`,
    {
      config: {
        model: CHIRP_STT_MODEL,
        languageCodes: ["en-US"],
        explicitDecodingConfig: { encoding: "LINEAR16", sampleRateHertz: 16_000, audioChannelCount: 1 },
        features: { enableAutomaticPunctuation: true },
      },
      content: Buffer.from(pcm16kMono).toString("base64"),
    },
  );
  return (reply.results ?? [])
    .map((r) => r.alternatives?.[0]?.transcript?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}
