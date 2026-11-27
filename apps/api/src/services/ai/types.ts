import type { AICapability } from "@aas/shared";

export type AIUsageMetadata = {
  inputUnits?: number;
  outputUnits?: number;
  providerRequestId?: string;
  estimatedCredits?: number;
};

export type AIProviderErrorCode =
  | "NOT_CONFIGURED"
  | "UNSUPPORTED"
  | "PROVIDER_ERROR"
  | "VALIDATION_ERROR";

export class AIProviderError extends Error {
  readonly code: AIProviderErrorCode;
  constructor(code: AIProviderErrorCode, message: string) {
    super(message);
    this.name = "AIProviderError";
    this.code = code;
  }
}

export interface AIProviderBase {
  readonly key: string;
  readonly displayName: string;
  readonly capabilities: readonly AICapability[];
  isConfigured(): boolean;
}

export type TextGenerationRequest = {
  prompt: string;
  system?: string;
  maxTokens?: number;
  /** BYOK override — preferred over server OPENAI_API_KEY when set. */
  apiKey?: string;
};

export type TextGenerationResult = {
  text: string;
  usage: AIUsageMetadata;
};

export interface TextGenerationProvider extends AIProviderBase {
  generateText(request: TextGenerationRequest): Promise<TextGenerationResult>;
}

export type ImageGenerationRequest = {
  prompt: string;
  width?: number;
  height?: number;
  referenceImageKey?: string;
  /** BYOK override — preferred over server OPENAI_API_KEY when set. */
  apiKey?: string;
};

export type ImageGenerationResult = {
  storageKeyHint: string;
  mimeType: string;
  bytes: Buffer;
  usage: AIUsageMetadata;
  /** True when a local/dev stand-in was returned instead of a live provider image. */
  placeholder?: boolean;
};

export interface ImageGenerationProvider extends AIProviderBase {
  generateImage(
    request: ImageGenerationRequest,
  ): Promise<ImageGenerationResult>;
}

export type SpeechGenerationRequest = {
  text: string;
  voiceId?: string;
  /** Provider-native where supported (e.g. OpenAI TTS speed, ElevenLabs stability). */
  speakingSpeed?: number;
  /** OpenVoice: optional FFmpeg post-process only (not a native model param). */
  pitch?: number;
  stability?: number;
  similarityBoost?: number;
  style?: string;
  tone?: string;
};

export type SpeechGenerationResult = {
  mimeType: string;
  bytes: Buffer;
  usage: AIUsageMetadata;
};

export interface SpeechGenerationProvider extends AIProviderBase {
  generateSpeech(
    request: SpeechGenerationRequest,
  ): Promise<SpeechGenerationResult>;
}

export type VoiceTrainingRequest = {
  sampleStorageKey: string;
  label?: string;
};

export type VoiceTrainingResult = {
  voiceId: string;
  usage: AIUsageMetadata;
};

export interface VoiceTrainingProvider extends AIProviderBase {
  trainVoice(request: VoiceTrainingRequest): Promise<VoiceTrainingResult>;
}

export type VideoGenerationRequest = {
  script: string;
  voiceId?: string;
  sceneImageKeys?: string[];
};

export type VideoGenerationResult = {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
  usage: AIUsageMetadata;
};

export interface VideoGenerationProvider extends AIProviderBase {
  generateVideo(
    request: VideoGenerationRequest,
  ): Promise<VideoGenerationResult>;
}
