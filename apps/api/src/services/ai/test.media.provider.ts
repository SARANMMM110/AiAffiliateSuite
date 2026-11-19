import {
  AIProviderError,
  type ImageGenerationProvider,
  type SpeechGenerationProvider,
  type VoiceTrainingProvider,
} from "./types.js";

/** Minimal valid 1×1 PNG */
export const TEST_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Tiny silent-ish WAV (header + silence) for preview/playback tests */
function buildSilentWav(durationSec = 0.4): Buffer {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}

function assertNonProduction(kind: string) {
  if (process.env.NODE_ENV === "production") {
    throw new AIProviderError(
      "UNSUPPORTED",
      `Test ${kind} provider cannot run in production`,
    );
  }
}

export const testSpeechProvider: SpeechGenerationProvider = {
  key: "test",
  displayName: "Test Speech Provider",
  capabilities: ["SPEECH"],
  isConfigured: () => true,
  async generateSpeech(request) {
    assertNonProduction("speech");
    if (!request.text.trim()) {
      throw new AIProviderError("VALIDATION_ERROR", "Text is required");
    }
    const speed = request.speakingSpeed && request.speakingSpeed > 0
      ? request.speakingSpeed
      : 1;
    const base = Math.min(3, 0.3 + request.text.length / 120);
    // Deterministic audible effect of speed for mock provider tests.
    const duration = Math.max(0.15, base / speed);
    return {
      mimeType: "audio/wav",
      bytes: buildSilentWav(duration),
      usage: {
        estimatedCredits: 1,
        providerRequestId: `test-speech:${request.voiceId ?? "default"}:${speed}`,
      },
    };
  },
};

export const testImageProvider: ImageGenerationProvider = {
  key: "test",
  displayName: "Test Image Provider",
  capabilities: ["IMAGE"],
  isConfigured: () => true,
  async generateImage(request) {
    assertNonProduction("image");
    if (!request.prompt.trim()) {
      throw new AIProviderError("VALIDATION_ERROR", "Prompt is required");
    }
    return {
      storageKeyHint: "test-image.png",
      mimeType: "image/png",
      bytes: TEST_PNG,
      usage: { estimatedCredits: 1, providerRequestId: "test-image" },
    };
  },
};

export const testVoiceTrainingProvider: VoiceTrainingProvider = {
  key: "test",
  displayName: "Mock Custom Voice Provider (TEST — not a live clone vendor)",
  capabilities: ["VOICE_TRAINING"],
  isConfigured: () => true,
  async trainVoice(request) {
    assertNonProduction("voice training");
    if (!request.sampleStorageKey) {
      throw new AIProviderError("VALIDATION_ERROR", "Sample is required");
    }
    return {
      // Deterministic mock custom voice id — visibly marked as test.
      voiceId: `mock_custom:${request.label ?? "default"}`,
      usage: { estimatedCredits: 1, providerRequestId: "mock-custom-train" },
    };
  },
};
