# Phase 12.00 — Free Voice Engine Audit

**Date:** 2026-11-11  
**Goal:** Self-hosted personal voice cloning with zero paid speech APIs

## Current AAS voice architecture (verified)

| Component | Location | Role |
|---|---|---|
| Voice profiles + consent | `apps/api/src/modules/voices/voice.service.ts` | CRUD, consent, training jobs |
| Voice training provider | `VoiceTrainingProvider.trainVoice` | Creates `providerVoiceId` |
| Speech provider | `SpeechGenerationProvider.generateSpeech` | Preview + scene narration |
| Registry | `apps/api/src/services/ai/registry.ts` | `test` / `openai` / `elevenlabs` / `openvoice` / stubs |
| Video READY gate | `requireReadyPersonalCustomVoice` | Rejects OpenAI built-ins |
| Storage | local/S3 abstraction | Sample + preview + scene audio |
| FFmpeg renderer | existing video pipeline | Unchanged |
| Local engine | `services/local-voice-engine` | OpenVoice V2 + MeloTTS CPU service |

## Gap closed in Phase 12

Personal custom voice synthesis no longer depends on paid ElevenLabs/OpenAI speech for the personal path when `openvoice` is selected. Mock `test` remains for CI.

## Phase 12 non-negotiables (met)

- No ElevenLabs / OpenAI paid speech for personal cloning path  
- No CUDA requirement  
- Do not modify `.venv310`  
- Isolated Python env for the voice engine  
- READY only after real local synthesis succeeds (prepare + smoke)  
- Same personal voice for Voice Testing + Video Studio  
