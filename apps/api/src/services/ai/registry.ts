import { OPENAI_BUILTIN_VOICE_SOURCE } from "@aas/shared";
import { env } from "../../config/env.js";
import {
  createElevenLabsSpeechProvider,
  createElevenLabsVoiceTrainingProvider,
} from "./elevenlabs.provider.js";
import { createFalImageProvider } from "./fal.image.provider.js";
import { createAnthropicTextProvider } from "./anthropic.provider.js";
import { createOpenAITextProvider } from "./openai.provider.js";
import { createOpenAIImageProvider } from "./openai.image.provider.js";
import { createOpenAISpeechProvider } from "./openai.speech.provider.js";
import {
  createOpenVoiceSpeechProvider,
  createOpenVoiceVoiceTrainingProvider,
} from "./openvoice.provider.js";
import {
  stubImageProvider,
  stubSpeechProvider,
  stubTextProvider,
  stubVideoProvider,
  stubVoiceTrainingProvider,
} from "./stub.provider.js";
import {
  testImageProvider,
  testSpeechProvider,
  testVoiceTrainingProvider,
} from "./test.media.provider.js";
import { testTextProvider } from "./test.provider.js";
import type {
  ImageGenerationProvider,
  SpeechGenerationProvider,
  TextGenerationProvider,
  VideoGenerationProvider,
  VoiceTrainingProvider,
} from "./types.js";

export type AIRegistry = {
  text: TextGenerationProvider;
  image: ImageGenerationProvider;
  speech: SpeechGenerationProvider;
  voiceTraining: VoiceTrainingProvider;
  video: VideoGenerationProvider;
};

function allowTestProviders() {
  return env().NODE_ENV !== "production";
}

function resolveTextProvider(): TextGenerationProvider {
  const cfg = env();
  if (cfg.AI_DEFAULT_TEXT_PROVIDER === "test") {
    return allowTestProviders() ? testTextProvider : stubTextProvider;
  }
  if (cfg.AI_DEFAULT_TEXT_PROVIDER === "openai") {
    return createOpenAITextProvider();
  }
  if (cfg.AI_DEFAULT_TEXT_PROVIDER === "anthropic") {
    return createAnthropicTextProvider();
  }
  return stubTextProvider;
}

function resolveSpeechProvider(): SpeechGenerationProvider {
  const cfg = env();
  if (cfg.AI_DEFAULT_SPEECH_PROVIDER === "test") {
    return allowTestProviders() ? testSpeechProvider : stubSpeechProvider;
  }
  if (cfg.AI_DEFAULT_SPEECH_PROVIDER === "elevenlabs") {
    return createElevenLabsSpeechProvider();
  }
  if (cfg.AI_DEFAULT_SPEECH_PROVIDER === "openai") {
    return createOpenAISpeechProvider();
  }
  if (cfg.AI_DEFAULT_SPEECH_PROVIDER === "openvoice") {
    return createOpenVoiceSpeechProvider();
  }
  return stubSpeechProvider;
}

function resolveImageProvider(): ImageGenerationProvider {
  const cfg = env();
  if (cfg.AI_DEFAULT_IMAGE_PROVIDER === "test") {
    return allowTestProviders() ? testImageProvider : stubImageProvider;
  }
  if (cfg.AI_DEFAULT_IMAGE_PROVIDER === "fal") {
    return createFalImageProvider();
  }
  if (cfg.AI_DEFAULT_IMAGE_PROVIDER === "openai") {
    return createOpenAIImageProvider();
  }
  return stubImageProvider;
}

function resolveVoiceTrainingProvider(): VoiceTrainingProvider {
  const cfg = env();
  if (cfg.AI_DEFAULT_VOICE_TRAINING_PROVIDER === "test") {
    return allowTestProviders()
      ? testVoiceTrainingProvider
      : stubVoiceTrainingProvider;
  }
  if (cfg.AI_DEFAULT_VOICE_TRAINING_PROVIDER === "elevenlabs") {
    return createElevenLabsVoiceTrainingProvider();
  }
  if (cfg.AI_DEFAULT_VOICE_TRAINING_PROVIDER === "openvoice") {
    return createOpenVoiceVoiceTrainingProvider();
  }
  return stubVoiceTrainingProvider;
}

export function createAIRegistry(
  overrides?: Partial<AIRegistry>,
): AIRegistry {
  return {
    text: resolveTextProvider(),
    image: resolveImageProvider(),
    speech: resolveSpeechProvider(),
    voiceTraining: resolveVoiceTrainingProvider(),
    video: stubVideoProvider,
    ...overrides,
  };
}

let singleton: AIRegistry | null = null;

export function getAIRegistry(): AIRegistry {
  if (!singleton) {
    singleton = createAIRegistry();
  }
  return singleton;
}

export function setAIRegistryForTests(registry: AIRegistry | null): void {
  singleton = registry;
}

/**
 * Built-in OpenAI catalog voices must use OpenAI TTS even when the default
 * speech provider is OpenVoice (personal cloning). Personal OpenVoice /
 * ElevenLabs voices keep the configured default speech provider.
 */
export function resolveSpeechProviderForVoice(voice: {
  providerKey: string;
  metadata?: unknown;
}): SpeechGenerationProvider {
  const meta =
    voice.metadata && typeof voice.metadata === "object"
      ? (voice.metadata as { source?: string })
      : null;
  if (meta?.source === OPENAI_BUILTIN_VOICE_SOURCE) {
    return createOpenAISpeechProvider();
  }
  return getAIRegistry().speech;
}
