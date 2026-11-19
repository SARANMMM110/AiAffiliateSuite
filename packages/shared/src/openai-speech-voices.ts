/**
 * OpenAI Speech API built-in voices — single source of truth.
 * Docs: https://developers.openai.com/api/docs/guides/text-to-speech
 * Model × voice matrix must not invent unsupported combinations.
 */

export const OPENAI_BUILTIN_SPEECH_VOICES = [
  "alloy",
  "ash",
  "ballad",
  "coral",
  "echo",
  "fable",
  "nova",
  "onyx",
  "sage",
  "shimmer",
  "verse",
  "marin",
  "cedar",
] as const;

export type OpenAIBuiltinSpeechVoice =
  (typeof OPENAI_BUILTIN_SPEECH_VOICES)[number];

/** Voices supported by tts-1 and tts-1-hd (official guide). */
export const OPENAI_TTS1_SPEECH_VOICES = [
  "alloy",
  "ash",
  "coral",
  "echo",
  "fable",
  "onyx",
  "nova",
  "sage",
  "shimmer",
] as const satisfies readonly OpenAIBuiltinSpeechVoice[];

export type OpenAITts1SpeechVoice = (typeof OPENAI_TTS1_SPEECH_VOICES)[number];

export const OPENAI_SPEECH_VOICES_BY_MODEL: Record<
  string,
  readonly OpenAIBuiltinSpeechVoice[]
> = {
  "tts-1": OPENAI_TTS1_SPEECH_VOICES,
  "tts-1-hd": OPENAI_TTS1_SPEECH_VOICES,
  "gpt-4o-mini-tts": OPENAI_BUILTIN_SPEECH_VOICES,
  "gpt-4o-mini-tts-2025-03-20": OPENAI_BUILTIN_SPEECH_VOICES,
  "gpt-4o-mini-tts-2025-12-15": OPENAI_BUILTIN_SPEECH_VOICES,
};

export const OPENAI_BUILTIN_VOICE_SOURCE = "openai_builtin" as const;

export const OPENAI_BUILTIN_VOICE_ACKNOWLEDGMENT =
  "I understand this is an AI-generated OpenAI built-in voice and not a clone of a human speaker. The audio is synthetic.";

function normalizeModel(model: string): string {
  return model.trim().toLowerCase();
}

/**
 * Allowlist for a Speech model. Unknown models that look like gpt-4o-mini-tts
 * get the full 13-voice set; bare tts-1* get the 9-voice set; otherwise full set.
 */
export function voicesForModel(model: string): readonly OpenAIBuiltinSpeechVoice[] {
  const key = normalizeModel(model);
  const exact = OPENAI_SPEECH_VOICES_BY_MODEL[key];
  if (exact) return exact;
  if (key.startsWith("tts-1")) return OPENAI_TTS1_SPEECH_VOICES;
  if (key.includes("gpt-4o-mini-tts")) return OPENAI_BUILTIN_SPEECH_VOICES;
  return OPENAI_BUILTIN_SPEECH_VOICES;
}

export function isOpenAISpeechVoiceAllowed(
  model: string,
  voiceId: string,
): boolean {
  const voice = voiceId.trim().toLowerCase();
  return voicesForModel(model).includes(voice as OpenAIBuiltinSpeechVoice);
}

/**
 * Resolve the voice string sent to OpenAI Speech.
 * - Non-empty voiceId must be allowlisted for the model (else throws).
 * - Missing/empty voiceId uses defaultVoice (else "alloy"), also validated.
 */
export function resolveOpenAISpeechVoice(
  model: string,
  voiceId?: string | null,
  defaultVoice = "alloy",
): OpenAIBuiltinSpeechVoice {
  const allowed = voicesForModel(model);
  const requested = voiceId?.trim();

  if (requested) {
    const normalized = requested.toLowerCase();
    if (!allowed.includes(normalized as OpenAIBuiltinSpeechVoice)) {
      throw new Error(
        `Unsupported OpenAI speech voice "${requested}" for model "${model}". ` +
          `Select a built-in voice: ${allowed.join(", ")}.`,
      );
    }
    return normalized as OpenAIBuiltinSpeechVoice;
  }

  const fallback = (defaultVoice.trim() || "alloy").toLowerCase();
  if (!allowed.includes(fallback as OpenAIBuiltinSpeechVoice)) {
    throw new Error(
      `OPENAI_TTS_VOICE "${defaultVoice}" is not supported for model "${model}". ` +
        `Use one of: ${allowed.join(", ")}.`,
    );
  }
  return fallback as OpenAIBuiltinSpeechVoice;
}
