# Phase 13.00 — Phase 12 Implementation Audit

**Date:** 2026-11-11  
**Purpose:** Evidence-based audit before end-to-end personal-voice validation

## Documents read

- `docs/PHASE12_FINAL_CLOSEOUT.md`
- `docs/PHASE12_00_FREE_VOICE_ENGINE_AUDIT.md`
- `docs/PHASE12_01_OPENVOICE_V2_TECHNICAL_AUDIT.md`
- `docs/PHASE12_04_CPU_COMPATIBILITY_REPORT.md`
- `docs/PHASE12_05_LOCAL_ENGINE_IMPLEMENTATION.md`
- `docs/PHASE12_09_PERFORMANCE_AND_SECURITY.md`
- `services/local-voice-engine/README.md`

## Files inspected (implementation)

| Area | Path |
|---|---|
| Engine server | `services/local-voice-engine/app/server.py` |
| Engine core | `services/local-voice-engine/app/engine.py` |
| Engine config | `services/local-voice-engine/app/config.py` |
| Start script | `services/local-voice-engine/scripts/start_engine.ps1` |
| Install script | `services/local-voice-engine/scripts/install_windows_cpu.ps1` |
| Smoke script | `services/local-voice-engine/scripts/smoke_cpu_inference.py` |
| OpenVoice adapters | `apps/api/src/services/ai/openvoice.provider.ts` |
| Registry | `apps/api/src/services/ai/registry.ts` |
| Env schema | `apps/api/src/config/env.ts` |
| Voice service | `apps/api/src/modules/voices/voice.service.ts` |
| Voice routes | `apps/api/src/modules/voices/voices.routes.ts` |
| Video service | `apps/api/src/modules/videos/video.service.ts` |
| Prisma VoiceProfile | `apps/api/prisma/schema.prisma` |

## Verified architecture

1. **Local engine** — FastAPI on `127.0.0.1:8095` via isolated `.venv`; endpoints `/health`, `/prepare-voice`, `/synthesize`, `DELETE /voices/{id}`.  
2. **Cloning mode** — Reference tone-color embedding + MeloTTS base speech (**not** per-user neural fine-tune).  
3. **Providers** — `AI_DEFAULT_*_PROVIDER=openvoice` selects local adapters; CI/tests keep `test`.  
4. **READY gate** — Training job calls prepare + readiness synth; Video Studio requires READY personal custom voice (rejects OpenAI built-ins).  
5. **Credits** — Existing `CREDIT_COST_VOICE_*` / scene costs unchanged.  
6. **FFmpeg** — Existing renderer path preserved.

## Known limitations

- CPU-only; first/warm synthesis can be slow (Phase 12 measured ~10s+ warm EN).  
- Native languages EN/ES/FR/ZH/JP/KR — Tamil **not** claimed.  
- Emotion / stability / expressiveness not native on OpenVoice V2.  
- Pitch is optional FFmpeg post-process, not a model parameter.  
- Phase 12 did **not** permanently switch local `.env` to openvoice.

## Missing prerequisites for E2E PASS

1. Temporary API env override to `openvoice` + engine URL.  
2. **Genuine user-recorded** sample submitted through Voice Training Studio.  
3. READY personal profile from that sample (not mock/`mock_custom`, not OpenAI built-in).  
4. API restart after env change so registry picks openvoice.  
5. Controlled Video Studio project with limited scenes + FFmpeg render.

## Risks before workflow

- If `.env` remains `SPEECH=openai` / `VOICE_TRAINING=test`, personal preparation will not use OpenVoice.  
- Silent cloud speech must be prevented (no OpenAI/ElevenLabs for this validation).  
- Without a real user recording, stages after engine readiness must be **BLOCKED** — do not fabricate profiles.
