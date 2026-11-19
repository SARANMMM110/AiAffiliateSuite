import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OPENAI_BUILTIN_SPEECH_VOICES,
  OPENAI_TTS1_SPEECH_VOICES,
  resolveOpenAISpeechVoice,
  voicesForModel,
} from "@aas/shared";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { AIProviderError } from "./types.js";
import { createOpenAISpeechProvider } from "./openai.speech.provider.js";

function baseEnv(extra: Record<string, string> = {}) {
  resetEnvCache();
  return loadEnv({
    ...process.env,
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: "postgresql://localhost/db",
    SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
    OPENAI_API_KEY: "sk-test-should-not-leak",
    OPENAI_TTS_MODEL: "tts-1",
    OPENAI_TTS_VOICE: "alloy",
    AI_DEFAULT_SPEECH_PROVIDER: "openai",
    ...extra,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetEnvCache();
});

describe("OpenAI speech voice catalog helpers", () => {
  it("exposes 9 voices for tts-1 and tts-1-hd", () => {
    expect(voicesForModel("tts-1")).toEqual([...OPENAI_TTS1_SPEECH_VOICES]);
    expect(voicesForModel("tts-1-hd")).toEqual([...OPENAI_TTS1_SPEECH_VOICES]);
    expect(voicesForModel("tts-1")).toHaveLength(9);
  });

  it("exposes all 13 voices for gpt-4o-mini-tts", () => {
    expect(voicesForModel("gpt-4o-mini-tts")).toEqual([
      ...OPENAI_BUILTIN_SPEECH_VOICES,
    ]);
    expect(voicesForModel("gpt-4o-mini-tts")).toHaveLength(13);
  });

  it("resolves default when voiceId omitted", () => {
    expect(resolveOpenAISpeechVoice("tts-1", undefined, "nova")).toBe("nova");
  });

  it("rejects invalid default env voice", () => {
    expect(() =>
      resolveOpenAISpeechVoice("tts-1", undefined, "marin"),
    ).toThrow(/OPENAI_TTS_VOICE/);
  });

  it("rejects model/voice mismatch", () => {
    expect(() => resolveOpenAISpeechVoice("tts-1", "marin")).toThrow(/marin/);
    expect(() => resolveOpenAISpeechVoice("tts-1", "cedar")).toThrow(/cedar/);
  });
});

describe("OpenAI speech provider", () => {
  it("reports not configured without a key", () => {
    baseEnv({ OPENAI_API_KEY: "" });
    expect(createOpenAISpeechProvider().isConfigured()).toBe(false);
  });

  it("returns mp3 bytes from a successful Speech API response", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        arrayBuffer: async () =>
          Uint8Array.from({ length: 64 }, () => 1).buffer,
      })),
    );

    const result = await createOpenAISpeechProvider().generateSpeech({
      text: "Hello from OpenAI speech adapter",
    });
    expect(result.mimeType).toBe("audio/mpeg");
    expect(result.bytes.byteLength).toBeGreaterThan(30);
  });

  it.each([...OPENAI_TTS1_SPEECH_VOICES])(
    "sends tts-1 voice %s in the request body",
    async (voice) => {
      baseEnv({ OPENAI_TTS_MODEL: "tts-1", OPENAI_TTS_VOICE: "alloy" });
      const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          voice?: string;
          model?: string;
          response_format?: string;
        };
        expect(body.model).toBe("tts-1");
        expect(body.voice).toBe(voice);
        expect(body.response_format).toBe("mp3");
        return {
          ok: true,
          arrayBuffer: async () =>
            Uint8Array.from({ length: 64 }, () => 1).buffer,
        };
      });
      vi.stubGlobal("fetch", fetchMock);

      await createOpenAISpeechProvider().generateSpeech({
        text: `Speak as ${voice}`,
        voiceId: voice,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([...OPENAI_TTS1_SPEECH_VOICES])(
    "sends tts-1-hd voice %s in the request body",
    async (voice) => {
      baseEnv({ OPENAI_TTS_MODEL: "tts-1-hd", OPENAI_TTS_VOICE: "alloy" });
      const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          voice?: string;
          model?: string;
        };
        expect(body.model).toBe("tts-1-hd");
        expect(body.voice).toBe(voice);
        return {
          ok: true,
          arrayBuffer: async () =>
            Uint8Array.from({ length: 64 }, () => 1).buffer,
        };
      });
      vi.stubGlobal("fetch", fetchMock);

      await createOpenAISpeechProvider().generateSpeech({
        text: `Speak as ${voice}`,
        voiceId: voice,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([...OPENAI_BUILTIN_SPEECH_VOICES])(
    "sends gpt-4o-mini-tts voice %s in the request body",
    async (voice) => {
      baseEnv({
        OPENAI_TTS_MODEL: "gpt-4o-mini-tts",
        OPENAI_TTS_VOICE: "alloy",
      });
      const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          voice?: string;
          model?: string;
        };
        expect(body.model).toBe("gpt-4o-mini-tts");
        expect(body.voice).toBe(voice);
        return {
          ok: true,
          arrayBuffer: async () =>
            Uint8Array.from({ length: 64 }, () => 1).buffer,
        };
      });
      vi.stubGlobal("fetch", fetchMock);

      await createOpenAISpeechProvider().generateSpeech({
        text: `Speak as ${voice}`,
        voiceId: voice,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("uses OPENAI_TTS_VOICE when voiceId is omitted", async () => {
    baseEnv({ OPENAI_TTS_VOICE: "echo" });
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { voice?: string };
      expect(body.voice).toBe("echo");
      return {
        ok: true,
        arrayBuffer: async () =>
          Uint8Array.from({ length: 64 }, () => 1).buffer,
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    await createOpenAISpeechProvider().generateSpeech({
      text: "Default env voice",
    });
  });

  it("rejects invalid voice identifiers with VALIDATION_ERROR", async () => {
    baseEnv();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createOpenAISpeechProvider().generateSpeech({
        text: "hi",
        voiceId: "elevenlabs-legacy-id-xyz",
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringMatching(/Unsupported OpenAI speech voice/i),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects marin on tts-1 (model/voice mismatch)", async () => {
    baseEnv({ OPENAI_TTS_MODEL: "tts-1" });
    vi.stubGlobal("fetch", vi.fn());

    await expect(
      createOpenAISpeechProvider().generateSpeech({
        text: "hi",
        voiceId: "marin",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("rejects invalid OPENAI_TTS_VOICE when voiceId omitted", async () => {
    baseEnv({
      OPENAI_TTS_MODEL: "tts-1",
      OPENAI_TTS_VOICE: "marin",
    });
    vi.stubGlobal("fetch", vi.fn());

    await expect(
      createOpenAISpeechProvider().generateSpeech({ text: "hi" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringMatching(/OPENAI_TTS_VOICE/i),
    });
  });

  it("throws NOT_CONFIGURED without API key at call time", async () => {
    baseEnv({ OPENAI_API_KEY: "" });
    await expect(
      createOpenAISpeechProvider().generateSpeech({ text: "hi" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("scrubs secrets from provider errors", async () => {
    baseEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 401,
        text: async () => "invalid sk-test-should-not-leak",
      })),
    );

    try {
      await createOpenAISpeechProvider().generateSpeech({ text: "hi" });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AIProviderError);
      expect(String((err as Error).message)).not.toContain(
        "sk-test-should-not-leak",
      );
    }
  });

  it("detects configuration when OPENAI_API_KEY is present without calling the network", () => {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) {
      expect(key).toBeFalsy();
      return;
    }
    baseEnv({ OPENAI_API_KEY: key });
    expect(createOpenAISpeechProvider().isConfigured()).toBe(true);
  });
});

// Controlled live OpenAI Speech smoke lives in:
// openai.speech.controlled-live.test.ts (Phase 4.1).
// Do not add ungated or duplicate paid Speech calls here.
