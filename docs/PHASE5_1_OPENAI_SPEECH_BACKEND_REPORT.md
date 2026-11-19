# Phase 5.1 — OpenAI Built-in Speech Backend

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Basis: `docs/PHASE5_0_OPENAI_SPEECH_MIGRATION_PLAN.md` (READY FOR IMPLEMENTATION)

**Scope:** Backend foundation for OpenAI built-in voices (catalog, adapter, READY profiles, API, tests).  
**Not in scope:** Voice Studio UI, speech default cutover, paid live tests, voice cloning.

---

## 1. Status summary

| Item | Status |
|------|--------|
| Shared voice catalog + model allowlists | **PASS** |
| Speech adapter honors / validates `voiceId` | **PASS** |
| `POST /api/voices/built-in` READY profiles | **PASS** |
| Preview uses selected `providerVoiceId` | **PASS** (mocked) |
| Scene narration voice passthrough | **PASS** (mocked) |
| Legacy ElevenLabs id guard under openai speech | **PASS** (mocked) |
| Existing voice-training tests | **PASS** |
| Full `pnpm test` | **PASS** (149 passed, 12 gated skipped) |
| Provider defaults unchanged | **PASS** |
| Paid API calls | **PASS** (none) |
| Voice Studio UI | **NOT VERIFIED** / remaining work |
| `AI_DEFAULT_SPEECH_PROVIDER=openai` cutover | **BLOCKED** (separate approval) |

---

## 2. Files created and modified

### Created

| File | Purpose |
|------|---------|
| `packages/shared/src/openai-speech-voices.ts` | Catalog, `OPENAI_SPEECH_VOICES_BY_MODEL`, `voicesForModel`, `resolveOpenAISpeechVoice` |
| `apps/api/src/modules/voices/voices.builtin.test.ts` | Built-in create / preview / legacy / ownership tests |
| `apps/api/src/modules/videos/scene-audio-builtin-voice.test.ts` | Narration voice passthrough + legacy fail |
| `docs/PHASE5_1_OPENAI_SPEECH_BACKEND_REPORT.md` | This report |

### Modified

| File | Change |
|------|--------|
| `packages/shared/src/schemas/voices.ts` | `CreateBuiltInVoiceProfileSchema`, source/id schemas |
| `packages/shared/src/index.ts` | Export speech voice helpers |
| `apps/api/src/services/ai/openai.speech.provider.ts` | Honor + validate `voiceId` |
| `apps/api/src/services/ai/openai.speech.provider.test.ts` | Expanded allowlist / default / mismatch coverage |
| `apps/api/src/modules/voices/voice.service.ts` | `createBuiltInVoice`, source mapping, compatibility assert |
| `apps/api/src/modules/voices/voices.routes.ts` | `POST /built-in` |
| `apps/api/src/modules/videos/video.service.ts` | Legacy voice guard before Speech call |
| `.env.example` | Document TTS model × voice allowlists |

### Not modified

- Local `apps/api/.env` defaults  
- Credit costs  
- ElevenLabs / fal adapters  
- Voice Studio UI  
- Prisma schema (built-in flagged via `metadata.source`)

---

## 3. Voice catalog and model allowlists

| Model | Voices |
|-------|--------|
| `tts-1`, `tts-1-hd` | `alloy`, `ash`, `coral`, `echo`, `fable`, `onyx`, `nova`, `sage`, `shimmer` (9) |
| `gpt-4o-mini-tts` (+ dated snapshots) | All 13 including `ballad`, `verse`, `marin`, `cedar` |

Helpers: `OPENAI_SPEECH_VOICES_BY_MODEL`, `voicesForModel(model)`, `resolveOpenAISpeechVoice(model, voiceId?, defaultVoice?)`.

---

## 4. Adapter voice-resolution behavior

1. Require `OPENAI_API_KEY` (`NOT_CONFIGURED` if missing).  
2. Resolve voice via `resolveOpenAISpeechVoice(OPENAI_TTS_MODEL, request.voiceId, OPENAI_TTS_VOICE)`.  
3. Non-empty unsupported `voiceId` → **`VALIDATION_ERROR`** (no silent ignore; no network call).  
4. Missing `voiceId` → env default; invalid env default also → **`VALIDATION_ERROR`**.  
5. MP3 `response_format`, timeouts, scrubbing unchanged.  
6. Interface `SpeechGenerationProvider` unchanged.

---

## 5. Built-in profile creation

`createBuiltInVoice`:

| Field | Value |
|-------|--------|
| `providerKey` | `openai` |
| `providerVoiceId` | selected built-in id |
| `status` | `READY` |
| `sampleAssetId` | `null` |
| Training job | none |
| Training credits | none |
| `metadata.source` | `openai_builtin` |
| Consent / ack | AI-generated disclosure (not cloning text) |

Response includes `source`, `providerVoiceId`, ownership preserved; soft-delete unchanged; historical rows not hard-deleted.

---

## 6. API route

`POST /api/voices/built-in` (authenticated)

- Body: `CreateBuiltInVoiceProfileSchema` (`builtInVoiceId`, `aiGeneratedAcknowledged: true`, optional name/statement).  
- Validates voice against configured `OPENAI_TTS_MODEL`.  
- Returns `201` + READY profile with `source: openai_builtin`.  
- Does not invoke training.

---

## 7. Preview and narration integration

| Path | Behavior |
|------|----------|
| Preview | READY built-in profiles work without training; passes `providerVoiceId` into Speech |
| Scene audio | Continues to pass `voice.providerVoiceId`; adapter now honors it |
| Legacy ids + `speech=openai` | Actionable `VALIDATION_ERROR` / HTTP 400 before OpenAI call |
| Credits | Preview/scene debit+refund unchanged; built-in create = **0** training debit |
| Storage / duration / FFmpeg | Unchanged contracts |

---

## 8. Test results

| Suite | Result |
|-------|--------|
| `openai.speech.provider.test.ts` | **PASS** (45) |
| `src/modules/voices` (incl. builtin + training + preview MIME) | **PASS** (9) |
| `scene-audio-builtin-voice.test.ts` | **PASS** (2) |
| `credit-hardening.test.ts` | **PASS** (5) |
| `ffmpeg.provider-formats.test.ts` | **PASS** (1) |
| Full `pnpm test` | **PASS** — shared 3; api **149 passed / 12 skipped**; web 3 |

Controlled-live suites remain **skipped** without `RUN_LIVE_AI_TESTS`.

---

## 9. Credit behavior

| Action | Debit |
|--------|-------|
| Create built-in voice | **0** |
| Voice preview | `CREDIT_COST_VOICE_PREVIEW` (1) — unchanged |
| Scene audio | `CREDIT_COST_SCENE_AUDIO` (1) — unchanged |
| Voice training (legacy path) | Unchanged when used |

---

## 10. Configuration before / after

| Variable | Before | After |
|----------|--------|-------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` | **unchanged** |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` | **unchanged** |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` | **unchanged** |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | **unchanged** |
| `VIDEO_RENDERER` | `ffmpeg` | **unchanged** |
| Local `.env` | — | **not modified** |

---

## 11. Confirmations

- **Zero paid API calls** in this milestone.  
- ElevenLabs / fal adapters **retained**.  
- No speech default cutover.  
- No Voice Studio UI implementation.

---

## 12. Remaining work (next milestones)

1. **Phase 5.2 — Voice Studio UI:** built-in picker, AI-generated disclosure, defer cloning UX, wire `POST /api/voices/built-in`.  
2. Optional gated live preview with a non-default built-in voice (separate approval).  
3. Separate approval to set `AI_DEFAULT_SPEECH_PROVIDER=openai`.  
4. Later: Realtime TTS before 2027-01-06; cloning decision remains deferred.

---

## 13. Final classification

| Deliverable | Classification |
|-------------|----------------|
| Phase 5.1 backend foundation | **PASS** |
| Automated non-live tests | **PASS** |
| Live Speech with built-in selection | **NOT VERIFIED** |
| Voice Studio UI | **BLOCKED** / not started |
| Speech provider default enablement | **BLOCKED** pending UI + approval |
