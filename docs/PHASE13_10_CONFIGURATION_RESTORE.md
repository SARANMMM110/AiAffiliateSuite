# Phase 13.10 — Configuration Restore

**Date:** 2026-11-11

## Temporary overrides

**Not applied** to `apps/api/.env` during Phase 13 (see `PHASE13_02`). Therefore no restore mutation was required.

## Effective values left in place

| Variable | Value |
|---|---|
| `AI_DEFAULT_SPEECH_PROVIDER` | `openai` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `LOCAL_VOICE_ENGINE_URL` | unset (code default `http://127.0.0.1:8095` when openvoice selected) |

Unrelated providers (`TEXT`/`IMAGE`/`VIDEO_RENDERER`) unchanged.

## Engine final state

Local OpenVoice engine remained **running** at validation close:

- URL: `http://127.0.0.1:8095/health`
- Observed earlier: `ok=true`, `ready=true`, `device=cpu`

User recordings / profiles / generated assets were **not** deleted.

## Status

**PASS**
