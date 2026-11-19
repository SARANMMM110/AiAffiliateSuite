import { afterEach, describe, expect, it, vi } from "vitest";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import {
  createOpenVoiceSpeechProvider,
  createOpenVoiceVoiceTrainingProvider,
  probeOpenVoiceEngineHealth,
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

describe("Phase 13 — OpenVoice failure/readiness paths (mocked, no paid APIs)", () => {
  it("reports engine unavailable when fetch fails", async () => {
    load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      }),
    );
    const health = await probeOpenVoiceEngineHealth();
    expect(health.ok).toBe(false);
  });

  it("reports not ready when health returns ok=false", async () => {
    load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ ok: false, error: "boom", checkpointsPresent: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const health = await probeOpenVoiceEngineHealth();
    expect(health.ok).toBe(false);
  });

  it("rejects synthesize without personal voice id", async () => {
    load();
    const speech = createOpenVoiceSpeechProvider();
    await expect(
      speech.generateSpeech({ text: "hello", voiceId: "" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("surfaces provider error on synthesize failure", async () => {
    load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("engine busy", { status: 500 })),
    );
    const speech = createOpenVoiceSpeechProvider();
    await expect(
      speech.generateSpeech({ text: "hello", voiceId: "ov_local_1" }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });

  it("trainVoice fails when engine health is not ok", async () => {
    load();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/health")) {
          return new Response(JSON.stringify({ ok: false }), { status: 200 });
        }
        return new Response("nope", { status: 500 });
      }),
    );
    const train = createOpenVoiceVoiceTrainingProvider();
    await expect(
      train.trainVoice({ sampleStorageKey: "users/u/voices/v/sample.wav" }),
    ).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });
});
