import { loadEnv, resetEnvCache } from "../../config/env.js";
import {
  createAIRegistry,
  setAIRegistryForTests,
  type AIRegistry,
} from "./registry.js";
import type { TextGenerationResult } from "./types.js";

/**
 * Shared helpers for Phase 3.7 / 3.9 controlled live OpenAI text tests.
 * Ordinary `pnpm test` must never enable these paths.
 */

export function isControlledLiveEnabled(): boolean {
  return process.env.RUN_LIVE_AI_TESTS === "1";
}

export function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export type CapturedTextUsage = {
  inputUnits: number | null;
  outputUnits: number | null;
  providerRequestId: string | null;
  textLength: number;
  callCount: number;
};

/**
 * Override Vitest setup defaults so app routes use real OpenAI text only.
 * Speech / image / voice stay on test adapters. Does not enable live network
 * by itself — callers must still gate with RUN_LIVE_AI_TESTS=1.
 */
export function activateLiveOpenAITextEnv(): void {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    throw new Error("OPENAI_API_KEY is required for controlled live text tests");
  }

  process.env.AI_DEFAULT_TEXT_PROVIDER = "openai";
  process.env.AI_DEFAULT_SPEECH_PROVIDER = "test";
  process.env.AI_DEFAULT_IMAGE_PROVIDER = "test";
  process.env.AI_DEFAULT_VOICE_TRAINING_PROVIDER = "test";
  process.env.VIDEO_RENDERER = process.env.VIDEO_RENDERER || "ffmpeg";
  process.env.OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
  process.env.JOB_WORKER_ENABLED = "false";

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
    OPENAI_MODEL: process.env.OPENAI_MODEL,
    AI_DEFAULT_TEXT_PROVIDER: "openai",
    AI_DEFAULT_SPEECH_PROVIDER: "test",
    AI_DEFAULT_IMAGE_PROVIDER: "test",
    AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
    VIDEO_RENDERER: process.env.VIDEO_RENDERER,
    JOB_WORKER_ENABLED: "false",
  });
}

export function assertNoSecretLeak(payload: unknown, apiKey?: string): void {
  const text = typeof payload === "string" ? payload : JSON.stringify(payload);
  expectNoKey(text, apiKey);
}

function expectNoKey(text: string, apiKey?: string): void {
  if (/sk-[a-zA-Z0-9_-]{10,}/.test(text)) {
    throw new Error("Secret-like token leaked into response/output");
  }
  if (apiKey && apiKey.length > 8 && text.includes(apiKey)) {
    throw new Error("API key leaked into response/output");
  }
  if (/Bearer\s+[A-Za-z0-9._-]{20,}/i.test(text)) {
    throw new Error("Authorization bearer value leaked into response/output");
  }
}

/**
 * Install registry with OpenAI text + one-call guard. Captures usage metadata.
 */
export function installOneShotOpenAITextRegistry(): {
  registry: AIRegistry;
  usage: CapturedTextUsage;
} {
  setAIRegistryForTests(null);
  const base = createAIRegistry();
  if (base.text.key !== "openai") {
    throw new Error(`Expected text provider openai, got ${base.text.key}`);
  }
  if (base.speech.key !== "test" || base.image.key !== "test") {
    throw new Error("Speech/image must remain on test adapters during text live tests");
  }
  if (base.voiceTraining.key !== "test") {
    throw new Error("Voice training must remain on test adapter during text live tests");
  }

  const usage: CapturedTextUsage = {
    inputUnits: null,
    outputUnits: null,
    providerRequestId: null,
    textLength: 0,
    callCount: 0,
  };

  const registry: AIRegistry = {
    ...base,
    text: {
      ...base.text,
      async generateText(request) {
        usage.callCount += 1;
        if (usage.callCount > 1) {
          throw new Error("Refusing more than one live text generation call");
        }
        const result: TextGenerationResult = await base.text.generateText(request);
        usage.inputUnits = result.usage?.inputUnits ?? null;
        usage.outputUnits = result.usage?.outputUnits ?? null;
        usage.providerRequestId = result.usage?.providerRequestId ?? null;
        usage.textLength = result.text?.length ?? 0;
        return result;
      },
    },
  };

  setAIRegistryForTests(registry);
  return { registry, usage };
}

export function restoreNonLiveTestDefaults(): void {
  process.env.AI_DEFAULT_TEXT_PROVIDER = "test";
  process.env.AI_DEFAULT_SPEECH_PROVIDER = "test";
  process.env.AI_DEFAULT_IMAGE_PROVIDER = "test";
  process.env.AI_DEFAULT_VOICE_TRAINING_PROVIDER = "test";
  process.env.VIDEO_RENDERER = "test";
  process.env.JOB_WORKER_ENABLED = "false";
  resetEnvCache();
  setAIRegistryForTests(null);
  try {
    loadEnv();
  } catch {
    // Ignore incomplete env during teardown outside Vitest setup.
  }
}

/**
 * Stub product-page fetch only; pass through OpenAI and other hosts.
 */
export function installSelectiveProductHtmlFetch(html: string): () => void {
  const realFetch = globalThis.fetch.bind(globalThis);
  const stub = (async (
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ): Promise<Response> => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : (input as Request).url;
    if (url.includes("api.openai.com")) {
      return realFetch(input, init);
    }
    return new Response(html, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }) as typeof fetch;

  globalThis.fetch = stub;
  return () => {
    globalThis.fetch = realFetch;
  };
}
