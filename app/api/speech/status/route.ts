import { NextResponse } from "next/server";
import { hasGoogleCredentials, TUTOR_VOICE } from "@/kernel/speech/google-cloud";
import { hasGroqCredentials } from "@/kernel/speech/whisper-cloud";

export async function GET() {
  return NextResponse.json({
    googleConfigured: hasGoogleCredentials(),
    groqConfigured: hasGroqCredentials(),
    tutorVoice: TUTOR_VOICE,
  });
}
