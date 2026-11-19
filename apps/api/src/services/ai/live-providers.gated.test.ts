import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { describeApiUrlReachability } from "../media/public-api-url.js";
import { createCreatomateRenderer } from "../rendering/creatomate.renderer.js";
import {
  createFfmpegRenderer,
  isFfmpegAvailable,
} from "../rendering/ffmpeg.renderer.js";
import { createElevenLabsSpeechProvider } from "./elevenlabs.provider.js";
import { createFalImageProvider } from "./fal.image.provider.js";
import { createOpenAITextProvider } from "./openai.provider.js";
import { createOpenAISpeechProvider } from "./openai.speech.provider.js";
import { createAIRegistry, setAIRegistryForTests } from "./registry.js";
import { extensionForMime } from "../rendering/media-extensions.js";

/**
 * Gated live tests:
 * - Configuration/safety cases always run (no paid network calls).
 * - LIVE suites require RUN_LIVE_AI_TESTS=1 AND the matching credential.
 * A skipped live suite is NOT a live-verified pass.
 */

function baseEnv(extra: Record<string, string>) {
  resetEnvCache();
  setAIRegistryForTests(null);
  return loadEnv({
    ...process.env,
    WEB_ORIGIN: process.env.WEB_ORIGIN ?? "http://localhost:5173",
    DATABASE_URL:
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@127.0.0.1:5432/ai_affiliate_suite?schema=public",
    SESSION_SECRET:
      process.env.SESSION_SECRET ??
      "test-session-secret-with-32-plus-characters!!",
    ...extra,
  });
}

afterEach(() => {
  resetEnvCache();
  setAIRegistryForTests(null);
});

describe("provider configuration gates (no paid calls)", () => {
  it("reports ElevenLabs speech as not configured without ELEVENLABS_API_KEY", async () => {
    baseEnv({
      ELEVENLABS_API_KEY: "",
      AI_DEFAULT_SPEECH_PROVIDER: "elevenlabs",
    });
    const provider = createElevenLabsSpeechProvider();
    expect(provider.isConfigured()).toBe(false);
    await expect(
      provider.generateSpeech({ text: "hello", voiceId: "voice" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("reports fal.ai as not configured without FAL_KEY", async () => {
    baseEnv({ FAL_KEY: "", AI_DEFAULT_IMAGE_PROVIDER: "fal" });
    const provider = createFalImageProvider();
    expect(provider.isConfigured()).toBe(false);
    await expect(
      provider.generateImage({ prompt: "product still" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("reports OpenAI Speech as not configured without OPENAI_API_KEY", async () => {
    baseEnv({ OPENAI_API_KEY: "", AI_DEFAULT_SPEECH_PROVIDER: "openai" });
    const provider = createOpenAISpeechProvider();
    expect(provider.isConfigured()).toBe(false);
    await expect(
      provider.generateSpeech({ text: "hello" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("reports OpenAI text as not configured without OPENAI_API_KEY", async () => {
    baseEnv({ OPENAI_API_KEY: "", AI_DEFAULT_TEXT_PROVIDER: "openai" });
    const provider = createOpenAITextProvider();
    expect(provider.isConfigured()).toBe(false);
    await expect(
      provider.generateText({ prompt: "hello" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("maps live provider MIME types for FFmpeg storage/temp paths", () => {
    expect(extensionForMime("audio/mpeg", "audio")).toBe("mp3");
    expect(extensionForMime("image/jpeg", "image")).toBe("jpg");
  });

  it("reports Creatomate as not configured without CREATOMATE_API_KEY", async () => {
    baseEnv({ CREATOMATE_API_KEY: "", VIDEO_RENDERER: "creatomate" });
    const renderer = createCreatomateRenderer();
    expect(renderer.isConfigured()).toBe(false);
    await expect(
      renderer.render({
        width: 640,
        height: 360,
        scenes: [],
      }),
    ).rejects.toThrow(/CREATOMATE_API_KEY/);
  });

  it("rejects localhost API_URL for Creatomate reachability", () => {
    expect(describeApiUrlReachability("http://localhost:4000").ok).toBe(false);
    expect(describeApiUrlReachability("https://127.0.0.1:4000").ok).toBe(false);
    expect(describeApiUrlReachability("https://staging.example.com").ok).toBe(
      true,
    );
  });

  it("rejects Creatomate render when API_URL is not publicly reachable", async () => {
    baseEnv({
      CREATOMATE_API_KEY: "creatomate_test_placeholder_not_a_real_key",
      API_URL: "http://localhost:4000",
      VIDEO_RENDERER: "creatomate",
    });
    await expect(
      createCreatomateRenderer().render({
        width: 640,
        height: 360,
        scenes: [
          {
            order: 0,
            imageBytes: Buffer.from("x"),
            audioBytes: Buffer.from("y"),
            imageMimeType: "image/png",
            audioMimeType: "audio/wav",
          },
        ],
        sceneAssetUrls: [
          {
            imageUrl: "http://localhost:4000/api/public/media/x",
            audioUrl: "http://localhost:4000/api/public/media/y",
          },
        ],
      }),
    ).rejects.toThrow(/HTTPS|reachable|API_URL/i);
  });

  it("blocks test providers when NODE_ENV=production at env load", () => {
    expect(() =>
      baseEnv({
        NODE_ENV: "production",
        AI_DEFAULT_TEXT_PROVIDER: "test",
        AI_DEFAULT_SPEECH_PROVIDER: "test",
        AI_DEFAULT_IMAGE_PROVIDER: "test",
        AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
        VIDEO_RENDERER: "test",
        COOKIE_SECURE: "true",
      }),
    ).toThrow(/not allowed when NODE_ENV=production/);
  });

  it("production stub registry reports providers as not configured", () => {
    baseEnv({
      NODE_ENV: "production",
      AI_DEFAULT_TEXT_PROVIDER: "stub",
      AI_DEFAULT_SPEECH_PROVIDER: "stub",
      AI_DEFAULT_IMAGE_PROVIDER: "stub",
      AI_DEFAULT_VOICE_TRAINING_PROVIDER: "stub",
      VIDEO_RENDERER: "stub",
      COOKIE_SECURE: "true",
      WEB_ORIGIN: "https://app.example.com",
    });
    const registry = createAIRegistry();
    expect(registry.speech.key).toBe("stub");
    expect(registry.image.key).toBe("stub");
    expect(registry.speech.isConfigured()).toBe(false);
    expect(registry.image.isConfigured()).toBe(false);
  });

  it("documents FFmpeg missing binary without claiming a live render", async () => {
    const available = await isFfmpegAvailable();
    if (!available) {
      expect(available).toBe(false);
      await expect(
        createFfmpegRenderer().render({
          width: 640,
          height: 360,
          scenes: [
            {
              order: 0,
              imageBytes: Buffer.from("png"),
              audioBytes: Buffer.from("wav"),
              imageMimeType: "image/png",
              audioMimeType: "audio/wav",
            },
          ],
        }),
      ).rejects.toThrow(/FFmpeg binary not found/);
      return;
    }
    // Binary present — still do not auto-run a live encode without RUN_LIVE_AI_TESTS.
    expect(available).toBe(true);
  });
});

const runLive = process.env.RUN_LIVE_AI_TESTS === "1";
const hasEleven = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
const hasCreatomate = Boolean(process.env.CREATOMATE_API_KEY?.trim());
const hasElevenVoice = Boolean(process.env.ELEVENLABS_TEST_VOICE_ID?.trim());

/**
 * LIVE suite — requires explicit RUN_LIVE_AI_TESTS=1.
 * Skipped suites are NOT live verification.
 *
 * Suggested order after keys are approved:
 * 1) OpenAI Speech (cheap TTS smoke)
 * 2) fal image (one small still)
 * 3) ElevenLabs TTS with ELEVENLABS_TEST_VOICE_ID
 * 4) Full Video Studio script → assets → FFmpeg render (app-level)
 */
describe.skipIf(!runLive)(
  "LIVE paid provider calls (opt-in RUN_LIVE_AI_TESTS=1 only)",
  () => {
    // Controlled OpenAI Speech live smoke lives in
    // openai.speech.controlled-live.test.ts (Phase 4.1) — one request only.
    // Controlled OpenAI text live smoke lives in openai.controlled-live.test.ts

    // Controlled fal.ai image live smoke lives in
    // fal.image.controlled-live.test.ts (Phase 4.5) — one request only.

    it.skipIf(!hasEleven || !hasElevenVoice)(
      "ElevenLabs TTS returns audio bytes (live)",
      async () => {
        baseEnv({
          ELEVENLABS_API_KEY: process.env.ELEVENLABS_API_KEY!,
          AI_DEFAULT_SPEECH_PROVIDER: "elevenlabs",
        });
        const result = await createElevenLabsSpeechProvider().generateSpeech({
          text: "Staging readiness live speech sample.",
          voiceId: process.env.ELEVENLABS_TEST_VOICE_ID!,
        });
        expect(result.bytes.byteLength).toBeGreaterThan(100);
        expect(result.mimeType).toMatch(/audio\//);
      },
    );

    it.skipIf(!hasCreatomate)(
      "Creatomate key configures renderer; public API_URL still required for MP4",
      () => {
        baseEnv({
          CREATOMATE_API_KEY: process.env.CREATOMATE_API_KEY!,
          API_URL: process.env.API_URL ?? "http://localhost:4000",
          VIDEO_RENDERER: "creatomate",
        });
        expect(createCreatomateRenderer().isConfigured()).toBe(true);
        const reach = describeApiUrlReachability(
          process.env.API_URL ?? "http://localhost:4000",
        );
        expect(typeof reach.ok).toBe("boolean");
      },
    );
  },
);
