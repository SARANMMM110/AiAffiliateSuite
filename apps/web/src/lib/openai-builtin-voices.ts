import {
  OPENAI_BUILTIN_VOICE_SOURCE,
  type OpenAIBuiltinSpeechVoice,
  type VoiceProfileSummary,
  voicesForModel,
} from "@aas/shared";

/**
 * UI speech model for built-in catalog display.
 * Defaults to `tts-1` (server schema default). Optional Vite override aligns
 * local UI with a non-default server OPENAI_TTS_MODEL without changing API contracts.
 */
export function getUiOpenAiTtsModel(): string {
  const fromEnv = import.meta.env.VITE_OPENAI_TTS_MODEL?.trim();
  return fromEnv || "tts-1";
}

export function listBuiltinVoicesForUi(
  model = getUiOpenAiTtsModel(),
): readonly OpenAIBuiltinSpeechVoice[] {
  return voicesForModel(model);
}

export function formatBuiltinVoiceLabel(voiceId: string): string {
  if (!voiceId) return "Voice";
  return voiceId.charAt(0).toUpperCase() + voiceId.slice(1);
}

export function isBuiltinVoiceProfile(
  voice: Pick<VoiceProfileSummary, "source" | "providerKey">,
): boolean {
  return voice.source === OPENAI_BUILTIN_VOICE_SOURCE;
}

export function voiceListSubtitle(
  voice: Pick<
    VoiceProfileSummary,
    "status" | "providerKey" | "source" | "providerVoiceId"
  >,
): string {
  if (isBuiltinVoiceProfile(voice)) {
    const id = voice.providerVoiceId
      ? formatBuiltinVoiceLabel(voice.providerVoiceId)
      : "Built-in";
    return `${voice.status} · OpenAI built-in · ${id}`;
  }
  if (voice.source === "legacy" || voice.providerKey === "elevenlabs") {
    return `${voice.status} · Legacy · ${voice.providerKey}`;
  }
  return `${voice.status} · ${voice.providerKey}`;
}
