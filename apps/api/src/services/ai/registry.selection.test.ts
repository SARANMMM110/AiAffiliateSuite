import { afterEach, describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { createAIRegistry, setAIRegistryForTests } from "./registry.js";

function load(extra: Record<string, string>) {
  resetEnvCache();
  setAIRegistryForTests(null);
  return loadEnv({
    ...process.env,
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: "postgresql://localhost/db",
    SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
    AI_DEFAULT_TEXT_PROVIDER: "test",
    AI_DEFAULT_SPEECH_PROVIDER: "test",
    AI_DEFAULT_IMAGE_PROVIDER: "test",
    AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
    VIDEO_RENDERER: "ffmpeg",
    ...extra,
  });
}

afterEach(() => {
  resetEnvCache();
  setAIRegistryForTests(null);
});

describe("AI registry text selection (no network)", () => {
  it("selects OpenAI text when AI_DEFAULT_TEXT_PROVIDER=openai", () => {
    load({
      AI_DEFAULT_TEXT_PROVIDER: "openai",
      OPENAI_API_KEY: "sk-test-not-used-for-network",
    });
    const registry = createAIRegistry();
    expect(registry.text.key).toBe("openai");
    expect(registry.text.isConfigured()).toBe(true);
    // Speech/image/voice remain test adapters for controlled text-only integration.
    expect(registry.speech.key).toBe("test");
    expect(registry.image.key).toBe("test");
    expect(registry.voiceTraining.key).toBe("test");
  });

  it("selects Anthropic text when AI_DEFAULT_TEXT_PROVIDER=anthropic", () => {
    load({
      AI_DEFAULT_TEXT_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "sk-ant-test-not-used-for-network",
      ANTHROPIC_MODEL: "claude-sonnet-5-5",
    });
    const registry = createAIRegistry();
    expect(registry.text.key).toBe("anthropic");
    expect(registry.text.displayName).toMatch(/Anthropic/i);
    expect(registry.text.isConfigured()).toBe(true);
  });

  it("keeps test text provider for ordinary local/dev configuration", () => {
    load({
      AI_DEFAULT_TEXT_PROVIDER: "test",
      OPENAI_API_KEY: "sk-present-but-not-selected",
    });
    const registry = createAIRegistry();
    expect(registry.text.key).toBe("test");
  });

  it("reports OpenAI text unconfigured without a key", () => {
    load({
      AI_DEFAULT_TEXT_PROVIDER: "openai",
      OPENAI_API_KEY: "",
    });
    const registry = createAIRegistry();
    expect(registry.text.key).toBe("openai");
    expect(registry.text.isConfigured()).toBe(false);
  });
});

describe("AI registry speech selection (no network)", () => {
  it("selects OpenAI speech when AI_DEFAULT_SPEECH_PROVIDER=openai", () => {
    load({
      AI_DEFAULT_SPEECH_PROVIDER: "openai",
      OPENAI_API_KEY: "sk-test-not-used-for-network",
    });
    const registry = createAIRegistry();
    expect(registry.speech.key).toBe("openai");
    expect(registry.speech.isConfigured()).toBe(true);
  });

  it("selects OpenVoice speech when AI_DEFAULT_SPEECH_PROVIDER=openvoice", () => {
    load({
      AI_DEFAULT_SPEECH_PROVIDER: "openvoice",
      AI_DEFAULT_VOICE_TRAINING_PROVIDER: "openvoice",
      LOCAL_VOICE_ENGINE_URL: "http://127.0.0.1:8095",
    });
    const registry = createAIRegistry();
    expect(registry.speech.key).toBe("openvoice");
    expect(registry.voiceTraining.key).toBe("openvoice");
  });

  it("keeps test speech provider by default in this suite", () => {
    load({});
    const registry = createAIRegistry();
    expect(registry.speech.key).toBe("test");
  });
});

describe("AI registry image selection (no network)", () => {
  it("selects OpenAI image when AI_DEFAULT_IMAGE_PROVIDER=openai", () => {
    load({
      AI_DEFAULT_IMAGE_PROVIDER: "openai",
      OPENAI_API_KEY: "sk-test-not-used-for-network",
      OPENAI_IMAGE_MODEL: "gpt-image-2.5-flare",
    });
    const registry = createAIRegistry();
    expect(registry.image.key).toBe("openai");
    expect(registry.image.displayName).toMatch(/OpenAI Images/i);
    expect(registry.image.isConfigured()).toBe(true);
  });

  it("reports OpenAI image unconfigured without a key", () => {
    load({
      AI_DEFAULT_IMAGE_PROVIDER: "openai",
      OPENAI_API_KEY: "",
    });
    const registry = createAIRegistry();
    expect(registry.image.key).toBe("openai");
    expect(registry.image.isConfigured()).toBe(false);
  });

  it("keeps test image provider when AI_DEFAULT_IMAGE_PROVIDER=test", () => {
    load({
      AI_DEFAULT_IMAGE_PROVIDER: "test",
      OPENAI_API_KEY: "sk-present-but-not-selected",
    });
    const registry = createAIRegistry();
    expect(registry.image.key).toBe("test");
    expect(registry.image.isConfigured()).toBe(true);
  });

  it("selects fal image when AI_DEFAULT_IMAGE_PROVIDER=fal", () => {
    load({
      AI_DEFAULT_IMAGE_PROVIDER: "fal",
      FAL_KEY: "fal-test-key-not-used",
    });
    const registry = createAIRegistry();
    expect(registry.image.key).toBe("fal");
    expect(registry.image.isConfigured()).toBe(true);
  });

  it("reports fal image unconfigured without FAL_KEY", () => {
    load({
      AI_DEFAULT_IMAGE_PROVIDER: "fal",
      FAL_KEY: "",
    });
    const registry = createAIRegistry();
    expect(registry.image.key).toBe("fal");
    expect(registry.image.isConfigured()).toBe(false);
  });
});
