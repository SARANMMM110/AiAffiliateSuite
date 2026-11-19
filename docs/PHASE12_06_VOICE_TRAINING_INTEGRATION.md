# Phase 12.06 — Voice Training Integration

**Date:** 2026-11-11

## Flow

1. User consents + records in Voice Training Studio  
2. Upload → storage + analysis  
3. `VOICE_TRAINING` job → `openvoice.trainVoice`  
4. Engine `POST /prepare-voice` extracts SE + smoke synth  
5. API readiness synth via `generateSpeech`  
6. Profile `READY` with `providerVoiceId` only after both succeed  

## Terminology

UI/docs: **prepare personal voice / reference embedding** — not “train a new neural model.”

## Consent

Existing consent gate retained. Unauthorized third-party cloning remains forbidden.
