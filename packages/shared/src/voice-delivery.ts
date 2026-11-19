import type { NarrationStyle, VoiceQualityControls, VoiceTone } from "./schemas/voices.js";

type DeliveryHint = { speakingSpeed: number; pitch: number };

/** Base delivery for each narration style (applied to personal + built-in speech). */
const STYLE_DELIVERY: Record<NarrationStyle, DeliveryHint> = {
  natural_conversation: { speakingSpeed: 1, pitch: 0 },
  professional: { speakingSpeed: 0.95, pitch: -0.08 },
  friendly: { speakingSpeed: 1.05, pitch: 0.08 },
  energetic: { speakingSpeed: 1.18, pitch: 0.14 },
  calm: { speakingSpeed: 0.85, pitch: -0.12 },
  storytelling: { speakingSpeed: 0.92, pitch: 0.04 },
  authoritative: { speakingSpeed: 0.9, pitch: -0.16 },
  emotional: { speakingSpeed: 0.96, pitch: 0.1 },
  educational: { speakingSpeed: 0.88, pitch: -0.06 },
  promotional: { speakingSpeed: 1.12, pitch: 0.12 },
};

/** Additive tone offsets on top of the selected style. */
const TONE_DELTA: Record<VoiceTone, DeliveryHint> = {
  neutral: { speakingSpeed: 0, pitch: 0 },
  happy: { speakingSpeed: 0.04, pitch: 0.08 },
  excited: { speakingSpeed: 0.08, pitch: 0.12 },
  sad: { speakingSpeed: -0.08, pitch: -0.14 },
  serious: { speakingSpeed: -0.04, pitch: -0.1 },
  curious: { speakingSpeed: 0.03, pitch: 0.06 },
  reassuring: { speakingSpeed: -0.03, pitch: -0.04 },
  empathetic: { speakingSpeed: -0.05, pitch: 0.02 },
  confident: { speakingSpeed: 0.02, pitch: -0.08 },
  inspirational: { speakingSpeed: 0.05, pitch: 0.06 },
  conversational: { speakingSpeed: 0.02, pitch: 0.02 },
  warm: { speakingSpeed: -0.02, pitch: 0.05 },
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/** Recompute speed/pitch from style + tone (used when the user picks a preset). */
export function deliveryFromStyleAndTone(
  style: NarrationStyle,
  tone: VoiceTone,
): DeliveryHint {
  const base = STYLE_DELIVERY[style] ?? STYLE_DELIVERY.natural_conversation;
  const delta = TONE_DELTA[tone] ?? TONE_DELTA.neutral;
  return {
    speakingSpeed: clamp(
      Number((base.speakingSpeed + delta.speakingSpeed).toFixed(2)),
      0.5,
      2,
    ),
    pitch: clamp(Number((base.pitch + delta.pitch).toFixed(2)), -1, 1),
  };
}

/** Apply a narration style while keeping the current tone. */
export function withNarrationStyle(
  settings: VoiceQualityControls,
  style: NarrationStyle,
): VoiceQualityControls {
  const delivery = deliveryFromStyleAndTone(style, settings.tone);
  return { ...settings, style, ...delivery };
}

/** Apply a tone while keeping the current narration style. */
export function withVoiceTone(
  settings: VoiceQualityControls,
  tone: VoiceTone,
): VoiceQualityControls {
  const delivery = deliveryFromStyleAndTone(settings.style, tone);
  return { ...settings, tone, ...delivery };
}

/**
 * Resolve numeric delivery params for speech providers.
 * Prefer explicit slider values on the settings object (already updated by UI presets).
 */
export function resolveSpeechDelivery(
  settings?: VoiceQualityControls | null,
): { speakingSpeed: number; pitch: number } {
  if (!settings) return { speakingSpeed: 1, pitch: 0 };
  return {
    speakingSpeed: clamp(settings.speakingSpeed ?? 1, 0.5, 2),
    pitch: clamp(settings.pitch ?? 0, -1, 1),
  };
}
