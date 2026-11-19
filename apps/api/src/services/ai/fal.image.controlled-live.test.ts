import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache, env } from "../../config/env.js";
import { extensionForMime } from "../rendering/media-extensions.js";
import { createFalImageProvider } from "./fal.image.provider.js";
import { createAIRegistry, setAIRegistryForTests } from "./registry.js";

/**
 * Phase 4.5 — controlled LIVE fal.ai image smoke.
 *
 * REQUIREMENTS:
 * - RUN_LIVE_AI_TESTS=1
 * - FAL_KEY set (server-side / dotenv)
 *
 * Exactly ONE image-generation request. No app credits. No speech/render.
 * Does NOT enable AI_DEFAULT_IMAGE_PROVIDER=fal in the application .env.
 */

const runLive = process.env.RUN_LIVE_AI_TESTS === "1";
const hasFal = Boolean(process.env.FAL_KEY?.trim());

afterEach(() => {
  resetEnvCache();
  setAIRegistryForTests(null);
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE fal.ai image (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasFal)(
      "smallest flux/schnell still (one request)",
      async () => {
        const key = process.env.FAL_KEY!.trim();
        const model =
          process.env.FAL_IMAGE_MODEL?.trim() || "fal-ai/flux/schnell";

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
          FAL_KEY: key,
          FAL_IMAGE_MODEL: model,
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          AI_DEFAULT_SPEECH_PROVIDER: "test",
          AI_DEFAULT_IMAGE_PROVIDER: "test",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
        });

        // App registry stays on test image; call fal adapter directly once.
        const registry = createAIRegistry();
        expect(registry.image.key).toBe("test");
        expect(env().FAL_IMAGE_MODEL).toBe(model);

        const provider = createFalImageProvider();
        expect(provider.key).toBe("fal");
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
                "Refusing more than one live fal image generation call",
              );
            }
            return provider.generateImage(request);
          },
        };

        const result = await guarded.generateImage({
          prompt:
            "Simple flat product photo of a blank notebook on a white desk, soft daylight, no text, no logos",
          width: 512,
          height: 512,
        });

        expect(callCount).toBe(1);
        expect(result.bytes.byteLength).toBeGreaterThan(100);
        expect(result.mimeType).toMatch(/^image\/(png|jpeg|webp)$/);
        expect(extensionForMime(result.mimeType, "image")).toMatch(
          /^(png|jpg|webp)$/,
        );

        const evidence = {
          model,
          mimeType: result.mimeType,
          byteSize: result.bytes.byteLength,
          extension: extensionForMime(result.mimeType, "image"),
          providerRequestId: result.usage?.providerRequestId ?? null,
          // Dimensions are not required on ImageGenerationResult; record null unless present elsewhere.
          width: null as number | null,
          height: null as number | null,
        };

        expect(JSON.stringify(evidence)).not.toContain(key);
        expect(JSON.stringify(evidence)).not.toMatch(/Key\s+\S+/i);
        expect(evidence.byteSize).toBeGreaterThan(100);
      },
      180_000,
    );
  },
);
