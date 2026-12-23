export interface CloudJudgeGuardResult {
  allowed: boolean;
  code?: "PUBLIC_CLOUD_JUDGE_PAUSED";
  reason?: string;
}

/**
 * Production billing safety guard for the paid model judge (Anthropic and Gemini), the twin of
 * `kernel/speech/cost-guard.ts`.
 *
 * - A request from a paired device (a valid, non-revoked device token) may always use the live
 *   judge: that is a family's own child, on a screen a guardian linked.
 * - With no paired device, the live judge stays on in local development (`npm run dev`,
 *   `npm run dev:ipad`) and test runs.
 * - With no paired device in `NODE_ENV === "production"`, the live judge is paused unless
 *   `QUARK_ALLOW_PUBLIC_CLOUD_JUDGE=1` is explicitly set. A visitor to the public preview is then
 *   judged by the word rule at $0, so the preview still works and can never run up a bill.
 */
export function isLiveJudgeAllowed(
  request: { pairedDevice: boolean },
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (request.pairedDevice) return true;
  if (env.NODE_ENV !== "production") return true;
  return env.QUARK_ALLOW_PUBLIC_CLOUD_JUDGE?.trim() === "1";
}

export function checkLiveJudgeGuard(
  request: { pairedDevice: boolean },
  env: Readonly<Record<string, string | undefined>> = process.env,
): CloudJudgeGuardResult {
  if (isLiveJudgeAllowed(request, env)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    code: "PUBLIC_CLOUD_JUDGE_PAUSED",
    reason: "The live answer judge is paused on the public preview to keep costs zero. Answers are judged by the word rule.",
  };
}
