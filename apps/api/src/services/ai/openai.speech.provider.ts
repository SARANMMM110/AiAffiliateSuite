import {
  resolveOpenAISpeechVoice,
  voicesForModel,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { AIProviderError, type SpeechGenerationProvider } from "./types.js";

function scrub(message: string): string {
  return message
    .replace(/sk-[a-zA-Z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
}

export {
  OPENAI_BUILTIN_SPEECH_VOICES,
  OPENAI_SPEECH_VOICES_BY_MODEL,
  OPENAI_TTS1_SPEECH_VOICES,
  isOpenAISpeechVoiceAllowed,
  resolveOpenAISpeechVoice,
  voicesForModel,
} from "@aas/shared";

/**
 * OpenAI Speech API adapter (TTS only — not voice cloning).
 * Official endpoint: POST /v1/audio/speech
 * Note: Speech models are deprecated toward Realtime API (shutdown Jan 2027).
 */
export function createOpenAISpeechProvider(): SpeechGenerationProvider {
  return {
    key: "openai",
    displayName: "OpenAI Speech",
    capabilities: ["SPEECH"],
    isConfigured: () => Boolean(env().OPENAI_API_KEY?.trim()),
    async generateSpeech(request) {
      const key = env().OPENAI_API_KEY?.trim();
      if (!key) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "OPENAI_API_KEY is missing. Set it server-side and AI_DEFAULT_SPEECH_PROVIDER=openai (TTS only — no cloning).",
        );
      }
      if (!request.text.trim()) {
        throw new AIProviderError("VALIDATION_ERROR", "Text is required");
      }
      if (request.text.length > 4096) {
        throw new AIProviderError(
          "VALIDATION_ERROR",
          "Text exceeds OpenAI Speech 4096 character limit",
        );
      }

      const model = env().OPENAI_TTS_MODEL || "tts-1";
      const defaultVoice = env().OPENAI_TTS_VOICE || "alloy";
      let voice: string;
      try {
        voice = resolveOpenAISpeechVoice(
          model,
          request.voiceId,
          defaultVoice,
        );
      } catch (err) {
        throw new AIProviderError(
          "VALIDATION_ERROR",
          err instanceof Error
            ? err.message
            : "Unsupported OpenAI speech voice",
        );
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60_000);
      try {
        const res = await fetch("https://api.openai.com/v1/audio/speech", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            input: request.text,
            voice,
            response_format: "mp3",
            // Native OpenAI TTS speed when provided (0.25–4.0).
            ...(request.speakingSpeed != null
              ? {
                  speed: Math.min(
                    4,
                    Math.max(0.25, request.speakingSpeed),
                  ),
                }
              : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const body = scrub(await res.text());
          if (res.status === 429) {
            throw new AIProviderError(
              "PROVIDER_ERROR",
              "OpenAI Speech rate limit exceeded",
            );
          }
          if (res.status === 401) {
            throw new AIProviderError(
              "PROVIDER_ERROR",
              "OpenAI Speech authentication failed",
            );
          }
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `OpenAI Speech failed (${res.status}): ${body.slice(0, 200)}`,
          );
        }

        const bytes = Buffer.from(await res.arrayBuffer());
        if (bytes.byteLength < 32) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "OpenAI Speech returned an empty audio payload",
          );
        }
        return {
          mimeType: "audio/mpeg",
          bytes,
          usage: {
            estimatedCredits: 1,
            outputUnits: request.text.length,
          },
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError("PROVIDER_ERROR", "OpenAI Speech timed out");
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          scrub(err instanceof Error ? err.message : "OpenAI Speech failed"),
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
