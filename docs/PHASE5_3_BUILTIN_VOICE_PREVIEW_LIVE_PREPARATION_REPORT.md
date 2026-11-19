# Phase 5.3 — Controlled Live OpenAI Built-in Voice Preview (Preparation)

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior: Phase 5.1 backend (**PASS**) · Phase 5.2 Voice Studio UI (**PASS**)  
Pattern mirror: `apps/api/src/services/ai/openai.scene-audio.controlled-live.test.ts`

**Scope:** Prepare one gated application-level live test for built-in voice preview.  
**Not executed.** No paid API calls. No provider-default or credit-cost changes. ElevenLabs/fal retained.

---

## 1. Status summary

| Item | Status |
|------|--------|
| App-level built-in preview controlled-live test created | **PASS** (PREPARED) |
| Live test executed | **NOT VERIFIED** (intentionally not run) |
| Ungated collection / skip without `RUN_LIVE_AI_TESTS=1` | **PASS** |
| Related non-live built-in / preview / scene-audio tests | **PASS** |
| Full `pnpm test` | **PASS** (149 api + 13 gated skipped; shared 3; web 15) |
| `AI_DEFAULT_SPEECH_PROVIDER` remaining `test` in `.env` | **PASS** |
| Paid Speech calls this phase | **None** |
| Speech / text / image / voice-training defaults unchanged | **PASS** |
| Cutover to `AI_DEFAULT_SPEECH_PROVIDER=openai` | **BLOCKED** (separate approval) |

---

## 2. Files inspected, created, and modified

### Inspected

| Path | Why |
|------|-----|
| `openai.scene-audio.controlled-live.test.ts` | App-level live pattern (one Speech call, drainJobs, credits) |
| `openai.speech.controlled-live.test.ts` | Provider-level Speech smoke (not used as this phase’s live path) |
| `controlled-live.helpers.ts` | Gate helpers, env activate/restore |
| `voices.builtin.test.ts` | Built-in create + mocked preview fixtures |
| `voice.service.ts` | `createBuiltInVoice`, `enqueueVoicePreview`, `processVoicePreviewJob` |
| `voices.routes.ts` | `POST /built-in`, `POST /:id/preview` |
| `openai-speech-voices.ts` (`@aas/shared`) | Model allowlists / non-default voice selection |
| `voice-preview-storage.test.ts` | MP3 MIME / storage conventions |
| `scene-audio-builtin-voice.test.ts` | `providerVoiceId` passthrough expectations |
| `apps/api/.env` | Confirm speech default remains `test` |

### Created

| File | Purpose |
|------|---------|
| `apps/api/src/services/ai/openai.builtin-voice-preview.controlled-live.test.ts` | Gated single-request app-level live test |
| `docs/PHASE5_3_BUILTIN_VOICE_PREVIEW_LIVE_PREPARATION_REPORT.md` | This report |

### Modified

None (preparation-only; no adapters, contracts, env, Prisma, or credit costs changed).

---

## 3. Exact test workflow

```text
Gate: RUN_LIVE_AI_TESTS=1 AND OPENAI_API_KEY
  → in-process AI_DEFAULT_SPEECH_PROVIDER=openai (restore after)
  → one-shot speech wrapper (refuse call #2)
  → hard-fail image + voiceTraining wrappers
  → register isolated user (credits ≥ 1)
  → POST /api/voices/built-in
       { builtInVoiceId: <non-default>, aiGeneratedAcknowledged: true, name }
       → READY openai_builtin profile (no Speech call; no training)
  → POST /api/voices/:id/preview { text }
       → debit CREDIT_COST_VOICE_PREVIEW (1)
       → enqueue VOICE_PREVIEW
  → drainJobs → processVoicePreviewJob
       → speech.generateSpeech({ text, voiceId: providerVoiceId })  // exactly 1
       → store users/{userId}/voices/{voiceId}/preview-*.mp3
       → generatedAsset + voice.previewAssetId
  → assert SUCCEEDED, MP3, debit once, no REFUND, no training/scene/render jobs
  → cleanupUserByEmail
```

| Field | Detail |
|-------|--------|
| File | `apps/api/src/services/ai/openai.builtin-voice-preview.controlled-live.test.ts` |
| Gate | `describe.skipIf(!RUN_LIVE_AI_TESTS)` + `it.skipIf(!OPENAI_API_KEY)` |
| Selected voice | Non-default allowlisted id via `voicesForModel(OPENAI_TTS_MODEL)`; prefers `coral` when default is `alloy` |
| Model | `OPENAI_TTS_MODEL` or schema default `tts-1` |
| Paid OpenAI Speech requests | **At most 1** |
| Timeout | 180s test budget |

---

## 4. Single-request limit enforcement

| Control | Status |
|---------|--------|
| Suite skipped unless `RUN_LIVE_AI_TESTS=1` | **PASS** |
| Exactly one `POST …/preview` enqueue | **PASS** (by construction) |
| Speech wrapper increments counter; throws on call `> 1` | **PASS** |
| Assert `speechCalls === 1` after success | **PASS** |
| No voice loop / second preview / scene audio / render / adapter smoke | **PASS** |
| No automatic retries | **PASS** |
| Image + voiceTraining wrappers throw if invoked | **PASS** |
| Assert zero `SCENE_AUDIO` / `SCENE_IMAGE` / `VIDEO_RENDER` / `BATCH_SCENE_ASSETS` / `VOICE_TRAINING` jobs for user | **PASS** |
| Assert exactly one `VOICE_PREVIEW` job for user | **PASS** |

If the single Speech request fails, the job fails and the suite stops — no retry path in the test.

---

## 5. Selected voice and model resolution

| Step | Behavior |
|------|----------|
| Model | `process.env.OPENAI_TTS_MODEL` trimmed, else `tts-1` |
| Default voice (env) | `OPENAI_TTS_VOICE` trimmed, else `alloy` |
| Selection | First of `coral`, `nova`, `echo`, `ash`, `shimmer` that is in `voicesForModel(model)` and ≠ default; else any other allowlisted voice |
| Assertion | Selected voice ≠ configured default (so preview proves non-default `providerVoiceId` passthrough) |
| Create | `resolveOpenAISpeechVoice` runs server-side inside `createBuiltInVoice` |
| Preview | Job payload + `generateSpeech({ voiceId })` must equal selected `providerVoiceId` (`seenVoiceId` assertion) |

Typical local case: model `tts-1`, default `alloy` → selected **`coral`**.

---

## 6. Expected credit debit and refund behavior

| Event | Credits |
|-------|---------|
| `POST /api/voices/built-in` | **0** (no training debit) |
| Successful preview | **−1** (`CREDIT_COST_VOICE_PREVIEW`, description “Voice preview”) |
| Success path | **No REFUND** |
| Failure path (not exercised live here) | Existing `processVoicePreviewJob` refunds on error |

Ledger checks after success: balance `before − 1`; exactly one `AI_GENERATION` / −1 / voice-preview debit; no `REFUND`; no voice-training debit descriptions.

---

## 7. Test isolation and cleanup

| Mechanism | Detail |
|-----------|--------|
| User | Unique email `phase53_builtin_preview_{timestamp}@example.com` |
| Ownership | Profile `userId` must match owner; assets owned by same user |
| Side effects blocked | Image / training wrappers; forbidden job-type count = 0 |
| Teardown | `restoreNonLiveTestDefaults()` + `cleanupUserByEmail` (voices, assets, jobs, credits, user) |
| Persistent `.env` | Not written; speech default restored to test afterEach |

---

## 8. Non-live test results

### Focused (no live gate)

| Suite | Result |
|-------|--------|
| `openai.builtin-voice-preview.controlled-live.test.ts` | **PASS** — 1 skipped |
| `voices.builtin.test.ts` | **PASS** — 5 |
| `voice-preview-storage.test.ts` | **PASS** — 2 |
| `scene-audio-builtin-voice.test.ts` | **PASS** — 2 |

### Full `pnpm test`

| Package | Result |
|---------|--------|
| `@aas/shared` | **PASS** — 3 |
| `@aas/api` | **PASS** — 149 passed, **13 skipped** (gated live, including new file) |
| `@aas/web` | **PASS** — 15 |

---

## 9. Confirmation: no paid API calls

| Check | Status |
|-------|--------|
| `RUN_LIVE_AI_TESTS` not set during preparation | **PASS** |
| New suite skipped under ordinary `pnpm test` | **PASS** |
| No other controlled-live suite executed | **PASS** |
| Live built-in preview outcome | **NOT VERIFIED** (by design) |

---

## 10. Confirmation: provider defaults unchanged

Verified in `apps/api/.env` after Phase 5.3 preparation:

| Variable | Value | Status |
|----------|-------|--------|
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` | **PASS** |
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` | **PASS** |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` | **PASS** |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | **PASS** |

In-process live override restores via `restoreNonLiveTestDefaults()` and does not persist to `.env`.

---

## 11. Exact PowerShell command (operator — run once when approved)

From the project root, with a valid `OPENAI_API_KEY` already available to the API process (e.g. from `apps/api/.env` loaded by Vitest setup):

```powershell
$env:RUN_LIVE_AI_TESTS="1"; pnpm --filter @aas/api exec vitest run src/services/ai/openai.builtin-voice-preview.controlled-live.test.ts
```

**Expect:** exactly **one** OpenAI Speech (TTS) request; **−1** preview credit for the isolated test user; suite then cleans up that user.

Do **not** combine with other controlled-live files in the same run.

---

## 12. Remaining / next

| Item | Classification |
|------|----------------|
| Operator execution of this gated suite | **NOT VERIFIED** |
| Speech default cutover | **BLOCKED** |
| Additional live scene-audio with built-in profile | Out of scope for 5.3 |

**Phase 5.3 preparation complete. Stopped before paid execution.**
