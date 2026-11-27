/** Actionable, secret-free configuration guidance for operators. */

export const SPEECH_NOT_CONFIGURED =
  "Speech provider is not configured. Set AI_DEFAULT_SPEECH_PROVIDER=openvoice|elevenlabs|openai. For free local personal voice use openvoice with LOCAL_VOICE_ENGINE_URL (default http://127.0.0.1:8095). Do not use the test provider in staging/production.";

export const IMAGE_NOT_CONFIGURED =
  "Image provider is not configured. Set AI_DEFAULT_IMAGE_PROVIDER=openai and OPENAI_API_KEY (server-only). Optional: OPENAI_IMAGE_MODEL. fal remains available with FAL_KEY if explicitly selected. Do not use the test provider in staging/production.";

export const VOICE_TRAINING_NOT_CONFIGURED =
  "Voice training provider is not configured. Set AI_DEFAULT_VOICE_TRAINING_PROVIDER=openvoice (free local OpenVoice engine) or elevenlabs with ELEVENLABS_API_KEY. Start services/local-voice-engine first. Do not use the test provider in staging/production.";

export const TEXT_NOT_CONFIGURED =
  "Text provider is not configured. Set AI_DEFAULT_TEXT_PROVIDER=anthropic and ANTHROPIC_API_KEY (or openai + OPENAI_API_KEY). Do not use the test provider in staging/production.";

export const VIDEO_RENDERER_NOT_CONFIGURED =
  "Video renderer is not configured. Set VIDEO_RENDERER=ffmpeg (with FFMPEG_PATH) or VIDEO_RENDERER=creatomate (with CREATOMATE_API_KEY and a public HTTPS API_URL). Do not use the test renderer in staging/production.";
