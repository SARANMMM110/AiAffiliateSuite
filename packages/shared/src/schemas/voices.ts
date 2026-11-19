import { z } from "zod";
import {
  OPENAI_BUILTIN_SPEECH_VOICES,
  OPENAI_BUILTIN_VOICE_ACKNOWLEDGMENT,
  OPENAI_BUILTIN_VOICE_SOURCE,
} from "../openai-speech-voices.js";

export const VoiceTrainingStatusSchema = z.enum([
  "PENDING",
  "UPLOADING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);
export type VoiceTrainingStatus = z.infer<typeof VoiceTrainingStatusSchema>;

export const VoiceProfileStatusSchema = z.enum([
  "DRAFT",
  "TRAINING",
  "READY",
  "FAILED",
  "DELETED",
]);
export type VoiceProfileStatus = z.infer<typeof VoiceProfileStatusSchema>;

export const VoiceProfileSourceSchema = z.enum([
  OPENAI_BUILTIN_VOICE_SOURCE,
  "trained",
  "legacy",
]);
export type VoiceProfileSource = z.infer<typeof VoiceProfileSourceSchema>;

/** Full catalog of documented OpenAI built-in speech voice ids. */
export const OpenAIBuiltinVoiceIdSchema = z.enum(OPENAI_BUILTIN_SPEECH_VOICES);
export type OpenAIBuiltinVoiceId = z.infer<typeof OpenAIBuiltinVoiceIdSchema>;

export const CreateVoiceProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  consentConfirmed: z.literal(true),
  consentStatement: z
    .string()
    .trim()
    .min(20)
    .max(2000)
    .default(
      "I confirm this sample is my own voice or a voice I am explicitly authorised to clone, and I consent to processing for AI voice training.",
    ),
});
export type CreateVoiceProfileInput = z.infer<typeof CreateVoiceProfileSchema>;

/**
 * Create a READY OpenAI built-in voice profile (no sample / training / cloning).
 * Model-specific allowlisting is enforced server-side against OPENAI_TTS_MODEL.
 */
export const CreateBuiltInVoiceProfileSchema = z.object({
  builtInVoiceId: OpenAIBuiltinVoiceIdSchema,
  name: z.string().trim().min(2).max(80).optional(),
  aiGeneratedAcknowledged: z.literal(true),
  acknowledgmentStatement: z
    .string()
    .trim()
    .min(20)
    .max(2000)
    .default(OPENAI_BUILTIN_VOICE_ACKNOWLEDGMENT),
});
export type CreateBuiltInVoiceProfileInput = z.infer<
  typeof CreateBuiltInVoiceProfileSchema
>;

export const NarrationStyleSchema = z.enum([
  "natural_conversation",
  "professional",
  "friendly",
  "energetic",
  "calm",
  "storytelling",
  "authoritative",
  "emotional",
  "educational",
  "promotional",
]);
export type NarrationStyle = z.infer<typeof NarrationStyleSchema>;

export const VoiceToneSchema = z.enum([
  "neutral",
  "happy",
  "excited",
  "sad",
  "serious",
  "curious",
  "reassuring",
  "empathetic",
  "confident",
  "inspirational",
  "conversational",
  "warm",
]);
export type VoiceTone = z.infer<typeof VoiceToneSchema>;

export const VoiceQualityControlsSchema = z.object({
  style: NarrationStyleSchema.default("natural_conversation"),
  tone: VoiceToneSchema.default("neutral"),
  /** 0.5–2.0; provider-native where supported */
  speakingSpeed: z.number().min(0.5).max(2).default(1),
  /** -1–1 relative pitch hint (post-process or provider) */
  pitch: z.number().min(-1).max(1).default(0),
  expressiveness: z.number().min(0).max(1).default(0.5),
  stability: z.number().min(0).max(1).default(0.5),
  clarity: z.number().min(0).max(1).default(0.5),
  emotionIntensity: z.number().min(0).max(1).default(0.4),
  pauseLength: z.number().min(0).max(1).default(0.3),
  emphasis: z.number().min(0).max(1).default(0.3),
});
export type VoiceQualityControls = z.infer<typeof VoiceQualityControlsSchema>;

export const UpdateVoiceProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferredSettings: VoiceQualityControlsSchema.optional(),
});
export type UpdateVoiceProfileInput = z.infer<typeof UpdateVoiceProfileSchema>;

export const SaveVoiceConfigurationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  settings: VoiceQualityControlsSchema,
});
export type SaveVoiceConfigurationInput = z.infer<
  typeof SaveVoiceConfigurationSchema
>;

/**
 * Clone a READY personal voice into a separate profile that reuses the same
 * trained provider voice id, with its own preferred delivery settings.
 */
export const CloneVoiceVariantSchema = z.object({
  name: z.string().trim().min(2).max(80),
  settings: VoiceQualityControlsSchema,
});
export type CloneVoiceVariantInput = z.infer<typeof CloneVoiceVariantSchema>;

export const VoicePreviewSchema = z.object({
  text: z.string().trim().min(3).max(1000),
  settings: VoiceQualityControlsSchema.optional(),
});
export type VoicePreviewInput = z.infer<typeof VoicePreviewSchema>;

export const VoiceProfileSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  status: VoiceProfileStatusSchema,
  providerKey: z.string(),
  providerVoiceId: z.string().nullable().optional(),
  source: VoiceProfileSourceSchema.nullable().optional(),
  trainingStatus: VoiceTrainingStatusSchema.nullable(),
  lastTrainingError: z.string().nullable().optional(),
  consentAcceptedAt: z.string().datetime(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  lastTrainedAt: z.string().datetime().nullable(),
  analysis: z.unknown().nullable().optional(),
  preferredSettings: VoiceQualityControlsSchema.nullable().optional(),
  savedConfigurations: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        settings: VoiceQualityControlsSchema,
        createdAt: z.string(),
        updatedAt: z.string(),
      }),
    )
    .optional(),
});
export type VoiceProfileSummary = z.infer<typeof VoiceProfileSummarySchema>;
