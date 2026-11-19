# Phase 13.02 — Local Validation Configuration

**Date:** 2026-11-11  
**Secrets:** Not displayed

## Pre-change values (`apps/api/.env`)

| Variable | Recorded value |
|---|---|
| `AI_DEFAULT_SPEECH_PROVIDER` | `openai` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `LOCAL_VOICE_ENGINE_URL` | *(unset — code default `http://127.0.0.1:8095`)* |
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` (unchanged) |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` (unchanged) |
| `VIDEO_RENDERER` | `ffmpeg` (unchanged) |

Root `.env` did not define the three personal-voice provider variables (API `.env` is authoritative for the running API).

## Temporary override required for OpenVoice E2E

```
AI_DEFAULT_VOICE_TRAINING_PROVIDER=openvoice
AI_DEFAULT_SPEECH_PROVIDER=openvoice
LOCAL_VOICE_ENGINE_URL=http://127.0.0.1:8095
```

## Action taken in Phase 13

**Not applied permanently.**  
Reason: No genuine user-recorded OpenVoice READY profile was available. Changing the live API to `openvoice` without a real recording would not unblock E2E and risks confusing other local work still using OpenAI text/image + test voice training.

## How to enable when ready to record

1. Edit `apps/api/.env` with the three values above.  
2. Restart the API process so `loadEnv` / registry re-read.  
3. Confirm registry speech + voiceTraining keys are `openvoice` (no secrets).  
4. Keep engine healthy at `:8095`.  
5. After Phase 13 E2E completes (or if aborted), restore:

```
AI_DEFAULT_SPEECH_PROVIDER=openai
AI_DEFAULT_VOICE_TRAINING_PROVIDER=test
# remove or leave LOCAL_VOICE_ENGINE_URL as preferred local default
```

## Status

**PASS** — Current values inspected and restore recipe documented without permanent default change.
