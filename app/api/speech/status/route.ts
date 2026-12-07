import { NextResponse } from "next/server";
import { isLiveCloudSpeechAllowed } from "@/kernel/speech/cost-guard";
import { hasGoogleCredentials, TUTOR_VOICE } from "@/kernel/speech/google-cloud";
import { hasGroqCredentials } from "@/kernel/speech/whisper-cloud";

export async function GET() {
  const cloudSpeechAllowed = isLiveCloudSpeechAllowed();
  return NextResponse.json({
    cloudSpeechAllowed,
    googleConfigured: cloudSpeechAllowed && hasGoogleCredentials(),
    groqConfigured: cloudSpeechAllowed && hasGroqCredentials(),
    tutorVoice: TUTOR_VOICE,
  });
}
