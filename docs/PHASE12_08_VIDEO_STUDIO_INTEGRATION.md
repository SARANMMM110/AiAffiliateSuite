# Phase 12.08 — Video Studio Integration

**Date:** 2026-11-11

## Gate

`requireReadyPersonalCustomVoice` unchanged — rejects OpenAI built-ins; requires READY personal `providerVoiceId`.

## Scene narration

`processSceneAudio` resolves the project’s personal voice and calls the active speech provider with preferred settings (`speakingSpeed`, `pitch`, …).

With:

```
AI_DEFAULT_SPEECH_PROVIDER=openvoice
AI_DEFAULT_VOICE_TRAINING_PROVIDER=openvoice
```

scene audio is generated locally — no OpenAI/ElevenLabs speech calls for personal narration.

## Generate All / FFmpeg

Existing job concurrency and FFmpeg renderer preserved. Scene audio is WAV/MP3 from the engine → measured duration → render.

## Fail closed

No silent fallback to built-in or cloud voices.
