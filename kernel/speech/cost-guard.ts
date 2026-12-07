export interface CloudSpeechGuardResult {
  allowed: boolean;
  code?: "PUBLIC_CLOUD_SPEECH_PAUSED";
  reason?: string;
}

/**
 * Production billing safety guard for paid Google Cloud (TTS/STT) and Groq (STT) APIs.
 *
 * - In local development (`npm run dev`, `npm run dev:ipad`) and test runs, live cloud
 *   speech stays enabled whenever local credentials are configured.
 * - In `NODE_ENV === "production"`, live paid cloud speech calls are refused unless
 *   `QUARK_ALLOW_PUBLIC_CLOUD_SPEECH=1` is explicitly set in the environment.
 *   Pre-cached MP3 files served from cache still work at $0 cost.
 */
export function isLiveCloudSpeechAllowed(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (env.NODE_ENV !== "production") {
    return true;
  }
  return env.QUARK_ALLOW_PUBLIC_CLOUD_SPEECH?.trim() === "1";
}

export function checkLiveCloudSpeechGuard(
  env: Readonly<Record<string, string | undefined>> = process.env,
): CloudSpeechGuardResult {
  if (isLiveCloudSpeechAllowed(env)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    code: "PUBLIC_CLOUD_SPEECH_PAUSED",
    reason:
      "Live cloud speech is paused on the public preview to keep costs zero. On-device Hold-to-Talk stays available in your browser.",
  };
}
