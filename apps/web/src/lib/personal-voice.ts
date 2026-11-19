import { OPENAI_BUILTIN_VOICE_SOURCE, type VoiceProfileSummary } from "@aas/shared";

/** READY personal custom voice — not an OpenAI built-in catalog voice. */
export function isReadyPersonalCustomVoice(
  voice: Pick<
    VoiceProfileSummary,
    "status" | "source" | "providerVoiceId" | "providerKey"
  >,
): boolean {
  if (voice.status !== "READY") return false;
  if (voice.source === OPENAI_BUILTIN_VOICE_SOURCE) return false;
  return Boolean(voice.providerVoiceId?.trim());
}

export function listReadyPersonalVoices(
  items: VoiceProfileSummary[],
): VoiceProfileSummary[] {
  return items.filter((v) => isReadyPersonalCustomVoice(v));
}

export function pickReadyPersonalVoice(
  items: VoiceProfileSummary[],
): VoiceProfileSummary | null {
  return listReadyPersonalVoices(items)[0] ?? null;
}
