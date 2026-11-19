# Phase 12.05 — Local Engine Implementation

**Date:** 2026-11-11

## Selected engine

**OpenVoice V2 + MeloTTS** (CPU), isolated at `services/local-voice-engine/`.

## Process boundary

| Layer | Responsibility |
|---|---|
| Express API | Profiles, consent, jobs, credits, Video Studio |
| `openvoice` adapters | HTTP client to local engine |
| Python FastAPI (`:8095`) | Model load, SE prepare, synthesize, health |
| Storage abstraction | Reference recordings + generated WAV/MP3 |

## Endpoints

- `GET /health`
- `POST /prepare-voice` (multipart audio) — extract SE + smoke synth
- `POST /synthesize` — MeloTTS + tone-color convert → WAV
- `DELETE /voices/{id}`

## Provider keys

- `AI_DEFAULT_VOICE_TRAINING_PROVIDER=openvoice`
- `AI_DEFAULT_SPEECH_PROVIDER=openvoice`
- `LOCAL_VOICE_ENGINE_URL=http://127.0.0.1:8095`

## Accurate product language

This prepares a **reference speaker embedding** (tone-color). It does **not** fine-tune a new neural model per user.

## Start

```powershell
cd services\local-voice-engine
.\scripts\start_engine.ps1
```
