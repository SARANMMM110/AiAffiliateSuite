import { afterEach, describe, expect, it, vi } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { AIProviderError } from "./types.js";
import { createOpenAITextProvider } from "./openai.provider.js";

describe("OpenAI text provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetEnvCache();
  });

  it("reports not configured without a key", () => {
    resetEnvCache();
    loadEnv({
      ...process.env,
      WEB_ORIGIN: "http://localhost:5173",
      DATABASE_URL: "postgresql://localhost/db",
      SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
      OPENAI_API_KEY: "",
      AI_DEFAULT_TEXT_PROVIDER: "openai",
    });
    const provider = createOpenAITextProvider();
    expect(provider.isConfigured()).toBe(false);
  });

  it("maps rate-limit failures without leaking secrets", async () => {
    resetEnvCache();
    loadEnv({
      ...process.env,
      WEB_ORIGIN: "http://localhost:5173",
      DATABASE_URL: "postgresql://localhost/db",
      SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
      OPENAI_API_KEY: "sk-test-should-not-appear-in-errors",
      AI_DEFAULT_TEXT_PROVIDER: "openai",
      OPENAI_MODEL: "gpt-4o-mini",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 429,
        text: async () =>
          'rate limit for sk-test-should-not-appear-in-errors Bearer abc.def',
      })),
    );

    const provider = createOpenAITextProvider();
    await expect(
      provider.generateText({ prompt: "hello" }),
    ).rejects.toMatchObject({
      name: "AIProviderError",
      message: expect.stringContaining("rate limit"),
    });

    try {
      await provider.generateText({ prompt: "hello" });
    } catch (err) {
      expect(err).toBeInstanceOf(AIProviderError);
      expect(String((err as Error).message)).not.toContain(
        "sk-test-should-not-appear",
      );
      expect(String((err as Error).message)).not.toContain("Bearer abc");
    }
  });

  it("accepts a successful completion payload", async () => {
    resetEnvCache();
    loadEnv({
      ...process.env,
      WEB_ORIGIN: "http://localhost:5173",
      DATABASE_URL: "postgresql://localhost/db",
      SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
      OPENAI_API_KEY: "sk-test-key",
      AI_DEFAULT_TEXT_PROVIDER: "openai",
      OPENAI_MODEL: "gpt-4o-mini",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          id: "cmpl_test",
          choices: [{ message: { content: "Subject: Hello\n\nBody" } }],
          usage: { prompt_tokens: 10, completion_tokens: 20 },
        }),
      })),
    );

    const provider = createOpenAITextProvider();
    const result = await provider.generateText({ prompt: "write email" });
    expect(result.text).toContain("Subject:");
    expect(result.usage.providerRequestId).toBe("cmpl_test");
  });

  it("detects configuration when OPENAI_API_KEY is present without calling the network", () => {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) {
      expect(key).toBeFalsy();
      return;
    }
    resetEnvCache();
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
      AI_DEFAULT_TEXT_PROVIDER: "openai",
    });
    expect(createOpenAITextProvider().isConfigured()).toBe(true);
  });
});

// Live network OpenAI text is centralized in openai.controlled-live.test.ts
// (requires RUN_LIVE_AI_TESTS=1). Do not add ungated paid calls here.
