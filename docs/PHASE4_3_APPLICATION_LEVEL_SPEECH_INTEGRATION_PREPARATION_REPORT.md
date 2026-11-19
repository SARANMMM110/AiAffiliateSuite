# Phase 4.3 — Application-Level OpenAI Speech Integration (Preparation)

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior: `docs/PHASE4_1_OPENAI_SPEECH_INTEGRATION_PREPARATION_REPORT.md` · Phase 4.2 adapter live smoke **PASSED** (operator)

## 1. Executive summary

| Item | Status |
|------|--------|
| Hardcoded scene `durationSec = 2` | **Fixed** — FFprobe/FFmpeg measurement (**TEST-VERIFIED**) |
| Voice preview `.wav` vs `audio/mpeg` mismatch | **Fixed** — MIME-driven extension (**TEST-VERIFIED**) |
| App-level scene-audio controlled live test | **PREPARED** (not executed) |
| `AI_DEFAULT_SPEECH_PROVIDER` | Remains **`test`** (not enabled globally) |
| Paid / live Speech calls this phase | **None** |
| Five OpenAI text workflows | Preserved (prior **LIVE-VERIFIED**; not re-run live) |
| OpenAI Speech adapter | Prior Phase 4.2 **LIVE-VERIFIED**; app path still **NOT VERIFIED** live |

---

## 2. Current workflow architecture

```text
POST /api/videos/:id/scenes/:sceneId/generate-audio
  → requireOwnedVideo
  → debit CREDIT_COST_SCENE_AUDIO (AI_GENERATION, −cost)
  → enqueueJob type=SCENE_AUDIO (resourceType=VideoScene)
  → worker / drainJobs → processSceneAudio
       → registry.speech.generateSpeech({ text, voiceId? })
       → measureAudioDurationSec(bytes, mime)   ← NEW (fail → refund, no asset)
       → storage.putObject(…-audio.{ext})
       → generatedAsset (AUDIO, userId, mime, providerKey)
       → videoScene.audioAssetId + durationSec (measured)
  → GET /api/uploads/:assetId (owner) / Video Studio <audio controls>
  → (later) enqueueRender → FFmpeg uses scene audio bytes + -shortest
```

Registry speech selection remains env-driven. Application default is still **`test`**; OpenAI is selected only inside the gated live test when opted in.

---

## 3. Audio duration fix

| Before | After |
|--------|-------|
| `durationSec: 2` hardcoded after success | `measureAudioDurationSec(speech.bytes, speech.mimeType)` via FFprobe (preferred) / FFmpeg fallback |

Implementation: `apps/api/src/services/rendering/audio-duration.ts`

- Writes a temp file with MIME-derived extension (`.mp3` / `.wav` / …)
- Calls existing `probeMediaFile`
- Requires finite **positive** duration; **does not invent** a substitute
- Temp directory always removed
- Probe failure → `AIProviderError` **before** asset create → existing refund path

Tests (**TEST-VERIFIED**):

- `audio-duration.test.ts` — normalize rules, empty payload, null probe, probe throw, injected MP3 path, real WAV + invalid bytes when FFmpeg present
- `scene-audio-duration.test.ts` — persistence ≠ 2, scene association, ownership, debit; corrupt audio → FAILED job + refund + no `audioAssetId`

---

## 4. Voice preview MIME fix

| Before | After |
|--------|-------|
| `preview-${uuid}.wav` always | `preview-${uuid}.${extensionForMime(mime)}` |

`audio/mpeg` → `.mp3`; `audio/wav` → `.wav`. MIME metadata unchanged. ElevenLabs MP3 and test WAV remain compatible. Voice training/cloning untouched.

Tests: `voice-preview-storage.test.ts` (**TEST-VERIFIED**).

---

## 5. Scene audio integration test preparation

| Field | Detail |
|-------|--------|
| File | `apps/api/src/services/ai/openai.scene-audio.controlled-live.test.ts` |
| Gate | `RUN_LIVE_AI_TESTS=1` + `OPENAI_API_KEY` |
| Path | Real `POST …/generate-audio` + `drainJobs` + `processSceneAudio` |
| Live Speech calls | **Max 1** (wrapped registry); image generation hard-fails if invoked |
| Scope | One user, one video (`sceneCount: 3`), audio for **one** scene only |
| Narration | `NovaDesk helps teams organize daily work.` |
| Model / voice | `tts-1` / `alloy` (env overrides allowed) |
| Asserts | Job SUCCEEDED, non-empty MP3, `.mp3` key, measured `durationSec`, ownership, debit −1, no refund, no other-scene audio, no render |
| Credits | Consumes **1** app credit when run |
| Status | **PREPARED** — **not executed** in Phase 4.3 |

---

## 6. Credit and refund verification

| Check | Finding | Status |
|-------|---------|--------|
| Cost | `CREDIT_COST_SCENE_AUDIO=1` (unchanged) | Preserved |
| Debit timing | At enqueue (single-scene) | Unchanged |
| Success | No refund | **TEST-VERIFIED** (scene-audio-duration) |
| Failure (bad audio / duration) | Refund once; no asset | **TEST-VERIFIED** |
| Worker retry on fail | `failJob(..., retry=false)` — no automatic re-run after failure | Code-reviewed |
| Same job re-process | SUCCEEDED jobs not reclaimed | Code-reviewed |
| Duplicate user clicks | Each enqueue uses new UUID `referenceId` / no `idempotencyKey` → **separate billable jobs** | Documented existing behavior (not changed) |

---

## 7. Storage and ownership verification

- Scene audio keys: `users/{userId}/videos/{videoId}/scenes/{sceneId}-audio.{ext}`
- Asset `userId` = video owner
- Uploads/media routes retain ownership checks (**TEST-VERIFIED** existing suites)
- Invalid audio never stored as READY when duration probe fails

---

## 8. Frontend compatibility

| Surface | Finding |
|---------|---------|
| Video Studio narration edit | Unchanged |
| Scene audio playback | `<audio controls src=/api/uploads/:id>` — browsers play MP3; MIME from asset |
| Scene `durationSec` | Returned by `GET /api/videos/:id`; **UI does not currently display** duration (no redesign added) |
| Voice Studio preview | Uses preview URL; storage extension now matches MIME |
| Test speech provider | Still default; WAV fixtures work with duration probe |

No provider-default or menu changes.

---

## 9. Security review

| Check | Status |
|-------|--------|
| Ownership on generate-audio | Enforced |
| Unauthorized asset access | Existing upload/signed-media tests |
| API keys server-side | Unchanged |
| Error sanitization (OpenAI Speech) | Prior **TEST-VERIFIED** |
| Temp probe files cleaned | `finally` in `measureAudioDurationSec` |
| No new arbitrary FS paths | Temp under OS tmpdir only |
| Live test secret leak asserts | Included in prepared suite |

---

## 10. Regression results

```text
RUN_LIVE_AI_TESTS=unset
pnpm test
```

| Package | Passed | Skipped | Failed |
|---------|-------:|--------:|-------:|
| `@aas/shared` | 3 | 0 | 0 |
| `@aas/api` | **71** | **10** | 0 |
| `@aas/web` | 3 | 0 | 0 |
| **Total** | **77** | **10** | **0** |

API: 24 files passed, 7 skipped (all controlled-live suites, including new scene-audio live file).  
FFmpeg tests passed. Paid API calls: **none**.  
E2E (`pnpm test:e2e`) is outside default `pnpm test` and was not run.

---

## 11. Files changed

| Path | Change |
|------|--------|
| `apps/api/src/services/rendering/audio-duration.ts` | **Added** — measure/normalize duration |
| `apps/api/src/services/rendering/audio-duration.test.ts` | **Added** |
| `apps/api/src/modules/videos/video.service.ts` | Use measured duration; fail closed |
| `apps/api/src/modules/videos/scene-audio-duration.test.ts` | **Added** |
| `apps/api/src/modules/voices/voice.service.ts` | MIME-based preview extension |
| `apps/api/src/modules/voices/voice-preview-storage.test.ts` | **Added** |
| `apps/api/src/services/ai/openai.scene-audio.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `docs/PHASE4_3_APPLICATION_LEVEL_SPEECH_INTEGRATION_PREPARATION_REPORT.md` | **Added** |

No FFmpeg renderer rewrite. No credit-cost changes. No `.env` provider default changes.

---

## 12. Configuration status

| Setting | Value |
|---------|-------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `FFMPEG_PATH` | existing |
| `OPENAI_MODEL` | `gpt-4o-mini` |
| `CREDIT_COST_SCENE_AUDIO` | `1` |

OpenAI Speech is **not** enabled globally.

---

## 13. Remaining blockers

| Item | Status |
|------|--------|
| Explicit approval before app-level live scene-audio test | **Required** |
| App-level OpenAI scene audio | **NOT VERIFIED** live (**PREPARED**) |
| Global `AI_DEFAULT_SPEECH_PROVIDER=openai` | Not enabled — separate decision after live pass |
| Video Studio duration display | Optional UX; API field ready |
| Enqueue idempotency for repeated generate-audio clicks | Existing multi-debit behavior; change needs approval |
| Full pipeline with live speech + live images + render | Out of scope |

---

## 14. Exact PowerShell command for future controlled live test

After **explicit approval** only:

```powershell
$env:RUN_LIVE_AI_TESTS="1"
pnpm --filter @aas/api exec vitest run src/services/ai/openai.scene-audio.controlled-live.test.ts
Remove-Item Env:RUN_LIVE_AI_TESTS -ErrorAction SilentlyContinue
```

Expect: one OpenAI Speech request, one credit debit, measured duration persisted. Do **not** set `AI_DEFAULT_SPEECH_PROVIDER=openai` in `.env` until a later enablement milestone.

---

## Status legend

- **LIVE-VERIFIED** — prior paid proof (adapter / text workflows)
- **TEST-VERIFIED** — non-live automated coverage for this phase’s fixes
- **PREPARED** — gated app live test ready; not run
- **NOT VERIFIED** — app-level OpenAI Speech path not live-proven yet
- **BLOCKED** — live execution blocked on approval only
