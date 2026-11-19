import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { createOpenAITextProvider } from "./openai.provider.js";
import { createAIRegistry, setAIRegistryForTests } from "./registry.js";

/**
 * Phase 3.7 — smallest controlled live OpenAI TEXT call.
 *
 * REQUIREMENTS (all must be true or this suite is skipped):
 * - RUN_LIVE_AI_TESTS=1
 * - OPENAI_API_KEY set (server-side / dotenv)
 *
 * Does NOT enable speech/image/voice live providers.
 * Does NOT call fal, ElevenLabs, or Gemini.
 * Ordinary `pnpm test` must never execute this body.
 */

const runLive = process.env.RUN_LIVE_AI_TESTS === "1";
const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());

afterEach(() => {
  resetEnvCache();
  setAIRegistryForTests(null);
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE OpenAI text (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasOpenAI)(
      "smallest gpt-4o-mini completion (maxTokens=16)",
      async () => {
        const key = process.env.OPENAI_API_KEY!.trim();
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
          OPENAI_MODEL: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          // Keep other capabilities on test adapters for this controlled step.
          AI_DEFAULT_SPEECH_PROVIDER: "test",
          AI_DEFAULT_IMAGE_PROVIDER: "test",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
        });

        const registry = createAIRegistry();
        expect(registry.text.key).toBe("openai");
        expect(registry.speech.key).toBe("test");
        expect(registry.image.key).toBe("test");
        expect(registry.voiceTraining.key).toBe("test");

        const provider = createOpenAITextProvider();
        expect(provider.isConfigured()).toBe(true);

        const result = await provider.generateText({
          system: "Reply with one short plain-text word only.",
          prompt: "Reply with exactly: ok",
          maxTokens: 16,
        });

        expect(result.text.trim().length).toBeGreaterThan(0);
        expect(result.text.toLowerCase()).not.toContain(key.toLowerCase());
        expect(result.text).not.toMatch(/sk-[a-zA-Z0-9_-]{10,}/);
      },
    );
  },
);
