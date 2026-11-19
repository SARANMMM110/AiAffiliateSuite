import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { extensionForMime } from "../rendering/media-extensions.js";
import { createOpenAISpeechProvider } from "./openai.speech.provider.js";
import { createAIRegistry, setAIRegistryForTests } from "./registry.js";

/**
 * Phase 4.1 — controlled LIVE OpenAI Speech (TTS) smoke.
 *
 * REQUIREMENTS (all must be true or this suite is skipped):
 * - RUN_LIVE_AI_TESTS=1
 * - OPENAI_API_KEY set (server-side / dotenv)
 *
 * Exactly ONE Speech API request. No credits/ledger. No video render.
 * Does NOT call ElevenLabs, fal.ai, Gemini, or OpenAI text/chat.
 * Does NOT enable AI_DEFAULT_SPEECH_PROVIDER for the running app (.env).
 */

const runLive = process.env.RUN_LIVE_AI_TESTS === "1";
const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());

afterEach(() => {
  resetEnvCache();
  setAIRegistryForTests(null);
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE OpenAI speech (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasOpenAI)(
      "smallest tts-1 alloy mp3 completion (one request)",
      async () => {
        const key = process.env.OPENAI_API_KEY!.trim();
        const model = process.env.OPENAI_TTS_MODEL?.trim() || "tts-1";
        const voice = process.env.OPENAI_TTS_VOICE?.trim() || "alloy";

        resetEnvCache();
        setAIRegistryForTests(null);
        loadEnv({
          ...process.env,
          WEB_ORIGIN: process.env.WEB_ORIGIN ?? "http://localhost:5173",
          DATABASE_URL:
            process.env.DATABASE_URL ??
            "postgresql://postgres:postgres@127.0.0.1:5432/ai_affiliate_suite?schema=public",
          SESSION_SECRET:
            process.env.SESSION_SECRET ??
            "test-session-secret-with-32-plus-characters!!",
          OPENAI_API_KEY: key,
          OPENAI_TTS_MODEL: model,
          OPENAI_TTS_VOICE: voice,
          // Keep app defaults for other modalities; this test calls the adapter directly.
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          AI_DEFAULT_SPEECH_PROVIDER: "test",
          AI_DEFAULT_IMAGE_PROVIDER: "test",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
        });

        const registry = createAIRegistry();
        expect(registry.speech.key).toBe("test");
        expect(registry.text.key).toBe("openai");

        const provider = createOpenAISpeechProvider();
        expect(provider.key).toBe("openai");
        expect(provider.isConfigured()).toBe(true);

        let callCount = 0;
        const guarded = {
          ...provider,
          async generateSpeech(
            request: Parameters<typeof provider.generateSpeech>[0],
          ) {
            callCount += 1;
            if (callCount > 1) {
              throw new Error("Refusing more than one live speech generation call");
            }
            return provider.generateSpeech(request);
          },
        };

        const result = await guarded.generateSpeech({
          text: "NovaDesk helps teams organize daily work.",
        });

        expect(callCount).toBe(1);
        expect(result.mimeType).toBe("audio/mpeg");
        expect(extensionForMime(result.mimeType, "audio")).toBe("mp3");
        expect(result.bytes.byteLength).toBeGreaterThan(100);

        // Provider does not return wall-clock duration; do not invent one.
        const evidence = {
          model,
          voice,
          mimeType: result.mimeType,
          byteSize: result.bytes.byteLength,
          durationSec: null as number | null,
          usageOutputUnits: result.usage?.outputUnits ?? null,
          httpImpliedOk: true,
        };
        expect(evidence.byteSize).toBeGreaterThan(100);
        expect(JSON.stringify(evidence)).not.toContain(key);
        expect(JSON.stringify(evidence)).not.toMatch(/sk-[a-zA-Z0-9_-]{10,}/);
        expect(result.bytes.toString("utf8")).not.toContain(key);
      },
      90_000,
    );
  },
);
