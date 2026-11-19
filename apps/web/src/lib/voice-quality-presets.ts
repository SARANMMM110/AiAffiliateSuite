import type { NarrationStyle, VoiceTone, VoiceQualityControls } from "@aas/shared";

export const NARRATION_PRESETS: Array<{
  id: NarrationStyle;
  label: string;
  description: string;
}> = [
  {
    id: "natural_conversation",
    label: "Natural Conversation",
    description: "Relaxed everyday delivery.",
  },
  {
    id: "professional",
    label: "Professional",
    description: "Clear, controlled business tone.",
  },
  {
    id: "friendly",
    label: "Friendly",
    description: "Warm and approachable.",
  },
  {
    id: "energetic",
    label: "Energetic",
    description: "Upbeat and motivating.",
  },
  {
    id: "calm",
    label: "Calm",
    description: "Soft, steady pacing.",
  },
  {
    id: "storytelling",
    label: "Storytelling",
    description: "Narrative rhythm with pauses.",
  },
  {
    id: "authoritative",
    label: "Authoritative",
    description: "Confident and decisive.",
  },
  {
    id: "emotional",
    label: "Emotional",
    description: "Expressive and heartfelt.",
  },
  {
    id: "educational",
    label: "Educational",
    description: "Patient instructional delivery.",
  },
  {
    id: "promotional",
    label: "Promotional",
    description: "Persuasive marketing energy.",
  },
];

export const VOICE_TONES: Array<{ id: VoiceTone; label: string }> = [
  { id: "neutral", label: "Neutral" },
  { id: "happy", label: "Happy" },
  { id: "excited", label: "Excited" },
  { id: "sad", label: "Sad" },
  { id: "serious", label: "Serious" },
  { id: "curious", label: "Curious" },
  { id: "reassuring", label: "Reassuring" },
  { id: "empathetic", label: "Empathetic" },
  { id: "confident", label: "Confident" },
  { id: "inspirational", label: "Inspirational" },
  { id: "conversational", label: "Conversational" },
  { id: "warm", label: "Warm" },
];

export const DEFAULT_VOICE_SETTINGS: VoiceQualityControls = {
  style: "natural_conversation",
  tone: "neutral",
  speakingSpeed: 1,
  pitch: 0,
  expressiveness: 0.5,
  stability: 0.5,
  clarity: 0.5,
  emotionIntensity: 0.4,
  pauseLength: 0.3,
  emphasis: 0.3,
};

/** Short user-facing hints for controls that actually affect personal voice. */
export const CONTROL_SUPPORT = {
  speakingSpeed: "Changes how fast your personal voice speaks",
  pitch: "Raises or lowers the pitch of your personal voice",
  expressiveness: "Not available for personal voice yet",
  stability: "Not available for personal voice yet",
  clarity: "Not available for personal voice yet",
  emotionIntensity: "Not available for personal voice yet",
  pauseLength: "Not available for personal voice yet",
  emphasis: "Not available for personal voice yet",
} as const;
