import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { extensionForMime } from "../rendering/media-extensions.js";
import {
  createOpenAIImageProvider,
  detectImageMimeType,
} from "./openai.image.provider.js";
import { createAIRegistry, setAIRegistryForTests } from "./registry.js";

/**
 * Phase 4.6 — controlled LIVE OpenAI Images smoke.
 *
 * REQUIREMENTS (all must be true or this suite is skipped):
 * - RUN_LIVE_AI_TESTS=1
 * - OPENAI_API_KEY set (server-side / dotenv)
 *
 * Exactly ONE Images API request. No credits/ledger. No speech/video/render.
 * Does NOT call ElevenLabs, fal.ai, Gemini, or OpenAI text/chat/speech.
 * Does NOT flip AI_DEFAULT_IMAGE_PROVIDER for the running app (.env).
 *
 * Do not execute this suite without explicit paid-call approval.
 */

const runLive = process.env.RUN_LIVE_AI_TESTS === "1";
const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());

afterEach(() => {
  resetEnvCache();
  setAIRegistryForTests(null);
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE OpenAI Images (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasOpenAI)(
      "smallest gpt-image generation via b64_json (one request)",
      async () => {
        const key = process.env.OPENAI_API_KEY!.trim();
        const model =
          process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-2.5-flare";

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
          OPENAI_IMAGE_MODEL: model,
          // Keep app defaults for other modalities; this test calls the adapter directly.
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          AI_DEFAULT_SPEECH_PROVIDER: "test",
          AI_DEFAULT_IMAGE_PROVIDER: "test",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
        });

        const registry = createAIRegistry();
        expect(registry.image.key).toBe("test");
        expect(registry.speech.key).toBe("test");

        const provider = createOpenAIImageProvider();
        expect(provider.key).toBe("openai");
        expect(provider.isConfigured()).toBe(true);

        let callCount = 0;
        const guarded = {
          ...provider,
          async generateImage(
            request: Parameters<typeof provider.generateImage>[0],
          ) {
            callCount += 1;
            if (callCount > 1) {
              throw new Error(
                "Refusing more than one live image generation call",
              );
            }
            return provider.generateImage(request);
          },
        };

        const result = await guarded.generateImage({
          prompt: "Simple flat product icon on a plain white background",
          width: 1280,
          height: 720,
        });

        expect(callCount).toBe(1);
        expect(result.mimeType).toMatch(/^image\/(png|jpeg|webp)$/);
        expect(detectImageMimeType(result.bytes)).toBe(result.mimeType);
        expect(extensionForMime(result.mimeType, "image")).toMatch(
          /^(png|jpg|webp)$/,
        );
        expect(result.bytes.byteLength).toBeGreaterThan(100);

        const evidence = {
          model,
          mimeType: result.mimeType,
          byteSize: result.bytes.byteLength,
          storageKeyHint: result.storageKeyHint,
          usageInputUnits: result.usage?.inputUnits ?? null,
          usageOutputUnits: result.usage?.outputUnits ?? null,
          httpImpliedOk: true,
        };
        expect(evidence.byteSize).toBeGreaterThan(100);
        expect(JSON.stringify(evidence)).not.toContain(key);
        expect(JSON.stringify(evidence)).not.toMatch(/sk-[a-zA-Z0-9_-]{10,}/);
        expect(result.bytes.toString("utf8")).not.toContain(key);
      },
      180_000,
    );
  },
);
