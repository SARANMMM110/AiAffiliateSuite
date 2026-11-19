import { env } from "../../config/env.js";
import { createStorageProvider } from "../storage/index.js";
import {
  AIProviderError,
  type SpeechGenerationProvider,
  type VoiceTrainingProvider,
} from "./types.js";

function scrub(message: string): string {
  return message
    .replace(/sk_[a-zA-Z0-9]+/g, "[redacted]")
    .replace(/xi-api-key["']?\s*[:=]\s*["']?[\w-]+/gi, "xi-api-key=[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
}

export function createElevenLabsSpeechProvider(): SpeechGenerationProvider {
  return {
    key: "elevenlabs",
    displayName: "ElevenLabs Speech",
    capabilities: ["SPEECH"],
    isConfigured: () => Boolean(env().ELEVENLABS_API_KEY?.trim()),
    async generateSpeech(request) {
      const key = env().ELEVENLABS_API_KEY?.trim();
      if (!key) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "ELEVENLABS_API_KEY is missing. Set it server-side and AI_DEFAULT_SPEECH_PROVIDER=elevenlabs.",
        );
      }
      if (!request.voiceId) {
        throw new AIProviderError(
          "VALIDATION_ERROR",
          "ElevenLabs speech requires a provider voice id (train a voice profile first).",
        );
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45_000);
      try {
        const res = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(request.voiceId)}`,
          {
            method: "POST",
            headers: {
              "xi-api-key": key,
              "Content-Type": "application/json",
              Accept: "audio/mpeg",
            },
            body: JSON.stringify({
              text: request.text,
              model_id: env().ELEVENLABS_TTS_MODEL,
              ...(request.stability != null || request.similarityBoost != null
                ? {
                    voice_settings: {
                      stability: request.stability ?? 0.5,
                      similarity_boost: request.similarityBoost ?? 0.75,
                    },
                  }
                : {}),
            }),
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          const body = scrub(await res.text());
          if (res.status === 429) {
            throw new AIProviderError(
              "PROVIDER_ERROR",
              "ElevenLabs rate limit exceeded",
            );
          }
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `ElevenLabs TTS failed (${res.status}): ${body.slice(0, 200)}`,
          );
        }
        const bytes = Buffer.from(await res.arrayBuffer());
        if (bytes.byteLength < 32) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "ElevenLabs TTS returned an empty audio payload",
          );
        }
        return {
          mimeType: "audio/mpeg",
          bytes,
          usage: { estimatedCredits: 1 },
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "ElevenLabs TTS timed out",
          );
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          scrub(err instanceof Error ? err.message : "ElevenLabs TTS failed"),
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export async function deleteElevenLabsVoice(providerVoiceId: string): Promise<void> {
  const key = env().ELEVENLABS_API_KEY?.trim();
  if (!key) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    await fetch(
      `https://api.elevenlabs.io/v1/voices/${encodeURIComponent(providerVoiceId)}`,
      {
        method: "DELETE",
        headers: { "xi-api-key": key },
        signal: controller.signal,
      },
    );
  } finally {
    clearTimeout(timer);
  }
}

export function createElevenLabsVoiceTrainingProvider(): VoiceTrainingProvider {
  return {
    key: "elevenlabs",
    displayName: "ElevenLabs Instant Voice Clone",
    capabilities: ["VOICE_TRAINING"],
    isConfigured: () => Boolean(env().ELEVENLABS_API_KEY?.trim()),
    async trainVoice(request) {
      const key = env().ELEVENLABS_API_KEY?.trim();
      if (!key) {
        throw new AIProviderError(
          "NOT_CONFIGURED",
          "ELEVENLABS_API_KEY is missing. Set it server-side and AI_DEFAULT_VOICE_TRAINING_PROVIDER=elevenlabs.",
        );
      }

      const storage = createStorageProvider();
      const sample = await storage.getObject(request.sampleStorageKey);
      if (!sample.byteLength) {
        throw new AIProviderError(
          "VALIDATION_ERROR",
          "Voice sample is empty",
        );
      }
      const form = new FormData();
      form.append("name", request.label ?? "Affiliate Suite Voice");
      form.append(
        "files",
        new Blob([sample], { type: "audio/wav" }),
        "sample.wav",
      );

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 90_000);
      try {
        // Official Instant Voice Clone uses POST /v1/voices/add
        const res = await fetch("https://api.elevenlabs.io/v1/voices/add", {
          method: "POST",
          headers: { "xi-api-key": key },
          body: form,
          signal: controller.signal,
        });
        if (!res.ok) {
          const body = scrub(await res.text());
          if (res.status === 429) {
            throw new AIProviderError(
              "PROVIDER_ERROR",
              "ElevenLabs rate limit exceeded",
            );
          }
          throw new AIProviderError(
            "PROVIDER_ERROR",
            `ElevenLabs voice clone failed (${res.status}): ${body.slice(0, 200)}`,
          );
        }
        const json = (await res.json()) as { voice_id?: string };
        if (!json.voice_id) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "ElevenLabs returned no voice_id",
          );
        }
        return {
          voiceId: json.voice_id,
          usage: { estimatedCredits: 1, providerRequestId: json.voice_id },
        };
      } catch (err) {
        if (err instanceof AIProviderError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "ElevenLabs voice clone timed out",
          );
        }
        throw new AIProviderError(
          "PROVIDER_ERROR",
          scrub(err instanceof Error ? err.message : "Voice clone failed"),
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
