import { afterEach, describe, expect, it, vi } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import {
  createOpenVoiceSpeechProvider,
  createOpenVoiceVoiceTrainingProvider,
} from "./openvoice.provider.js";

function load() {
  resetEnvCache();
  loadEnv({
    ...process.env,
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: "postgresql://localhost/db",
    SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
    AI_DEFAULT_SPEECH_PROVIDER: "openvoice",
    AI_DEFAULT_VOICE_TRAINING_PROVIDER: "openvoice",
    LOCAL_VOICE_ENGINE_URL: "http://127.0.0.1:8095",
  });
}

afterEach(() => {
  resetEnvCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("openvoice providers (mocked HTTP — no paid APIs)", () => {
  it("generateSpeech returns WAV bytes from local engine", async () => {
    load();
    const wav = Buffer.alloc(64, 1);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(wav, {
          status: 200,
          headers: { "content-type": "audio/wav" },
        });
      }),
    );
    const provider = createOpenVoiceSpeechProvider();
    const result = await provider.generateSpeech({
      text: "Hello local voice",
      voiceId: "smoke_openvoice_cpu",
      speakingSpeed: 1.1,
    });
    expect(result.mimeType).toContain("audio");
    expect(result.bytes.byteLength).toBe(64);
    expect(provider.key).toBe("openvoice");
  });

  it("rejects empty text", async () => {
    load();
    const provider = createOpenVoiceSpeechProvider();
    await expect(
      provider.generateSpeech({ text: "  ", voiceId: "x" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("trainVoice fails closed when engine health is down", async () => {
    load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/health")) {
          return new Response(JSON.stringify({ ok: false }), { status: 503 });
        }
        return new Response("unexpected", { status: 500 });
      }),
    );
    const provider = createOpenVoiceVoiceTrainingProvider();
    await expect(
      provider.trainVoice({ sampleStorageKey: "users/u/voices/v/a.wav" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });
});
