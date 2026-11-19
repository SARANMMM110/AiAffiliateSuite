import type { AICapability } from "@aas/shared";
import {
  AIProviderError,
  type ImageGenerationProvider,
  type ImageGenerationRequest,
  type SpeechGenerationProvider,
  type SpeechGenerationRequest,
  type TextGenerationProvider,
  type TextGenerationRequest,
  type VideoGenerationProvider,
  type VideoGenerationRequest,
  type VoiceTrainingProvider,
  type VoiceTrainingRequest,
} from "./types.js";

const CAPABILITIES = [
  "TEXT",
  "IMAGE",
  "SPEECH",
  "VOICE_TRAINING",
  "VIDEO",
] as const satisfies readonly AICapability[];

function notImplemented(kind: string): never {
  throw new AIProviderError(
    "NOT_CONFIGURED",
    `Stub AI provider cannot execute ${kind}. Configure a real provider and its server-only API key.`,
  );
}

export const stubTextProvider: TextGenerationProvider = {
  key: "stub",
  displayName: "Stub Text Provider",
  capabilities: CAPABILITIES,
  isConfigured: () => false,
  async generateText(_request: TextGenerationRequest) {
    return notImplemented("text generation");
  },
};

export const stubImageProvider: ImageGenerationProvider = {
  key: "stub",
  displayName: "Stub Image Provider",
  capabilities: CAPABILITIES,
  isConfigured: () => false,
  async generateImage(_request: ImageGenerationRequest) {
    return notImplemented("image generation");
  },
};

export const stubSpeechProvider: SpeechGenerationProvider = {
  key: "stub",
  displayName: "Stub Speech Provider",
  capabilities: CAPABILITIES,
  isConfigured: () => false,
  async generateSpeech(_request: SpeechGenerationRequest) {
    return notImplemented("speech generation");
  },
};

export const stubVoiceTrainingProvider: VoiceTrainingProvider = {
  key: "stub",
  displayName: "Stub Voice Training Provider",
  capabilities: CAPABILITIES,
  isConfigured: () => false,
  async trainVoice(_request: VoiceTrainingRequest) {
    return notImplemented("voice training");
  },
};

export const stubVideoProvider: VideoGenerationProvider = {
  key: "stub",
  displayName: "Stub Video Provider",
  capabilities: CAPABILITIES,
  isConfigured: () => false,
  async generateVideo(_request: VideoGenerationRequest) {
    return notImplemented("video generation");
  },
};
