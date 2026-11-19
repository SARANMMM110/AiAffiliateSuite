# PHASE 6 — Video Generation Pipeline Readiness Audit

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Nature: **AUDIT ONLY** — no application changes, no paid calls, no live tests, no DB mutations, no job enqueue.  
Primary source: Phase 6 video-generation pipeline **evidence pack** (read-only code audit).  
Secondary sources: prior phase reports cited below (claims not re-executed).

---

## 1. Executive summary

The application **implements** a complete async video pipeline:

`create → analyze → script → scene image/audio (single or batch) → FFmpeg render → download`

OpenAI text, image, and speech are selectable via the AI registry; local FFmpeg is the default renderer path. Credit debit/refund hooks exist for script, scene image, scene audio, and render.

**Overall readiness verdict: READY WITH LIMITATIONS** for engineering planning and Phase 6.1 hardening.  
**BLOCKED** for claiming a production-proven complete live video workflow.

| Verdict question | Answer |
|------------------|--------|
| Can the current application *in principle* generate a complete video with OpenAI Images + OpenAI Speech + FFmpeg? | **Yes, as implemented** — wired paths exist |
| Is provider-level live verification complete for every stage? | **Partial** — see §4 |
| Is single-operation application-level live verification complete? | **Partial** — script yes; image/audio claims incomplete/unavailable as dedicated finals |
| Is deterministic local FFmpeg verification present? | **Yes** (test/deterministic assets) |
| Is a complete single-video live E2E (OpenAI image + speech + FFmpeg) verified? | **NOT VERIFIED** |
| Is a complete multi-scene live pipeline verified? | **NOT VERIFIED** |
| Safest next milestone | **Phase 6.1 — reliability/security hardening** (non-paid), then a separately approved controlled live E2E |

**Explicit statement:** A complete multi-scene live pipeline using OpenAI Images + OpenAI Speech + FFmpeg has **not** been verified.

---

## 2. Audit scope and safety confirmation

| Constraint | Status |
|------------|--------|
| No OpenAI / fal / ElevenLabs network calls | **PASS** |
| No `RUN_LIVE_AI_TESTS=1` | **PASS** |
| No job enqueue / scene generate / render | **PASS** |
| No test users / video projects / DB writes | **PASS** |
| No `.env` / code / schema / dependency changes | **PASS** |
| Evidence pack not overwritten | **PASS** (pack remains transcript/artifact source; this file is the audit report only) |
| Only deliverable | `docs/PHASE6_VIDEO_PIPELINE_READINESS_AUDIT.md` |

Prior reports consulted (availability):

| Report | Available |
|--------|-----------|
| `PHASE3_9_OPENAI_WORKFLOW_EXPANSION_FINAL_REPORT.md` | Yes — Video Script **LIVE-VERIFIED** |
| `PHASE4_3_APPLICATION_LEVEL_SPEECH_INTEGRATION_PREPARATION_REPORT.md` | Yes — app scene-audio **PREPARED** |
| `PHASE4_5_FAL_IMAGE_AND_VIDEO_PIPELINE_PREPARATION_REPORT.md` | Yes — cites Phase 4.2/4.4 LIVE claims |
| `PHASE4_6_OPENAI_IMAGES_ADAPTER_REPORT.md` | Yes — adapter live **NOT VERIFIED** in that phase |
| `PHASE4_8_SCENE_IMAGE_LIVE_PREPARATION_REPORT.md` | Yes — app scene-image **PREPARED**, live **NOT VERIFIED** |
| `PHASE5_0` … `PHASE5_5` speech/UI/cutover reports | Yes — secondary LIVE claims; preview operator pass recorded in 5.4 |
| Dedicated `PHASE4_2` / `PHASE4_4` / `PHASE4_7` finals | **Unavailable** |

---

## 3. Architecture (from evidence pack)

```text
Create video (sync)
  → N scenes order 0..n-1 (schema min 3 / max 12; FE create uses sceneCount: 5)
POST /analyze → PRODUCT_ANALYSIS → SSRF-safe fetch + product fields
POST /script → debit VIDEO_SCRIPT → SCRIPT_GENERATION
       → OpenAI text JSON → persist script + per-scene title/narration/imagePrompt
POST …/scenes/:id/generate-image → debit → SCENE_IMAGE → registry image → storage → imageAssetId
POST …/scenes/:id/generate-audio → debit → SCENE_AUDIO → registry speech (+ voice guard)
       → duration probe → storage → audioAssetId + durationSec
POST /generate-all → BATCH_SCENE_ASSETS (sequential image then audio per scene; inline process*)
POST /render → precheck all scenes have image+audio → debit → VIDEO_RENDER
       → FFmpeg 1280×720 H.264/AAC → MP4 ftyp check → renderAssetId
GET /download → owned render asset stream
```

**Orchestration model:** Manual / UI-driven stages. No automatic DAG runs script→assets→render without user enqueue. Batch assets is the only multi-scene helper.

**Worker:** `apps/api/src/services/jobs/worker.ts` polls (`JOB_WORKER_POLL_MS`, default 1500), claims `QUEUED` jobs, runs processors, always `failJob(..., false)`.

**Status machine (implemented enum):**  
`DRAFT` → `ANALYZING` → `DRAFT` → `SCRIPT_READY` → `GENERATING_ASSETS` → `READY_TO_RENDER` / `SCENES_READY` → `RENDERING` → `COMPLETED` | `FAILED`

---

## 4. Verification layers (kept separate)

These layers must not be conflated.

### 4.1 Provider-level live verification

| Capability | Evidence | Status |
|------------|----------|--------|
| OpenAI text (incl. Video Script provider path) | Phase 3.9 final | **LIVE-VERIFIED** (operator) |
| OpenAI Speech adapter | Cited as Phase 4.2 in later docs; dedicated `PHASE4_2` file **unavailable** | **Claimed** / **not independently re-verified here** |
| OpenAI Images adapter | Phase 4.6 prepared gated smoke; live **not** executed in 4.6; Phase 5.0 claims LIVE; dedicated 4.7 final **unavailable** | **Claimed secondary** / **NOT independently re-verified** |

### 4.2 Single-operation application-level verification

| Operation | Evidence | Status |
|-----------|----------|--------|
| Video script (`POST /api/videos/:id/script` + job) | Phase 3.9 | **LIVE-VERIFIED** |
| Scene audio app path | Phase 4.3 PREPARED; Phase 4.4 claimed in 4.5/5.0; `PHASE4_4` file **unavailable** | **Claimed secondary** / **NOT independently re-verified** |
| Scene image app path | Phase 4.8 PREPARED (live not run); Phase 5.0 claims LIVE; `PHASE4_7` unavailable | **Claimed secondary** / **NOT independently re-verified** |
| Built-in voice **preview** | Phase 5.3 operator pass recorded in Phase 5.4 | **LIVE-VERIFIED** (preview only — **not** scene narration) |
| Product analyze network fetch | Not established as LIVE in cited finals | **NOT VERIFIED** |

### 4.3 Deterministic / local FFmpeg verification

| Evidence | Status |
|----------|--------|
| `ffmpeg.renderer.test.ts` — real MP4 when binary available | Present (non-live suite; not re-run this audit) |
| `ffmpeg.provider-formats.test.ts` — PNG + MP3 ingest | Present |
| `videos.ffmpeg-app.test.ts` — app render/download/credits/refund | Present |
| FFmpeg with **live OpenAI-generated** scene assets | **NOT VERIFIED** |

### 4.4 Complete end-to-end live verification

| Scope | Status |
|-------|--------|
| Full single-video live: OpenAI Images + OpenAI Speech + FFmpeg | **NOT VERIFIED** |
| Full multi-scene live pipeline | **NOT VERIFIED** |

---

## 5. Stage-by-stage readiness matrix

| Stage | Implementation | Automated (non-live) | Live verification | Main risk | Readiness |
|-------|----------------|----------------------|-------------------|-----------|-----------|
| Script | Async `SCRIPT_GENERATION` via `enqueueScript` / `processScriptGeneration` | `videos.test.ts` | **LIVE-VERIFIED** (3.9) | Duplicate debit (no idempotency) | **READY WITH LIMITATIONS** |
| Images | Async `SCENE_IMAGE` + batch inline `processSceneImage`; OpenAI via registry | Unit + gated live prepared | Adapter/app **claimed**; dedicated finals incomplete | Scene ownership gap; orphan assets; re-debit | **READY WITH LIMITATIONS** |
| Speech | Async `SCENE_AUDIO` + batch; voice guard; duration probe | Strong non-live (`scene-audio-*`) | Adapter/app **claimed**; preview LIVE; dedicated 4.4 missing | Same ownership/idempotency gaps | **READY WITH LIMITATIONS** |
| Assets | Local/S3 storage; `GeneratedAsset`; path pattern `users/{userId}/videos/...` | Uploads/storage tests | Single-ops claimed only | Delete/regen orphans | **READY WITH LIMITATIONS** |
| Background jobs | `BackgroundJob` + worker poll/claim | Job paths in video tests | N/A as live E2E | Retries disabled; batch SUCCEEDED on partial fail | **READY WITH LIMITATIONS** |
| FFmpeg | `enqueueRender` / `processVideoRender` / `ffmpeg.renderer.ts` | Strong local | Not with live OpenAI assets | **No process timeout** | **READY WITH LIMITATIONS** |
| Frontend | Video Studio stages + polling | Partial unit/e2e (test adapters) | Non-paid UI smoke limited (5.5) | Render ungated; no per-scene generate client | **READY WITH LIMITATIONS** |
| Full single-video OpenAI+FFmpeg | Wired | Test-provider E2E only | **NOT VERIFIED** | Cost + partial failure | **BLOCKED** (verification) |
| Full multi-scene OpenAI+FFmpeg | Wired | Test-provider E2E only | **NOT VERIFIED** | Cost × scenes | **BLOCKED** (verification) |

---

## 6. Detailed stage findings (evidence pack)

### 6.1 Script generation — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Route | `POST /api/videos/:id/script` → `videoService.enqueueScript` → HTTP **202** (`videos.routes.ts`) |
| Async | Debit then enqueue `SCRIPT_GENERATION`; worker → `processScriptGeneration` |
| Provider | `getAIRegistry().text.generateText` |
| Scenes | Create: `order` 0..n-1; schema `sceneCount` 3–12 default 5 (`packages/shared/src/schemas/videos.ts`). Processor updates title/narration/imagePrompt by order |
| Credits | `CREDIT_COST_VIDEO_SCRIPT` default **2**; debit before enqueue; refund in processor catch |
| Idempotency | **None** — `referenceId: video-script:${videoId}:${randomUUID()}`; duplicate POSTs → duplicate jobs/debits |
| Persistence | `VideoProject.script`, status `SCRIPT_READY` |

### 6.2 Scene image generation — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Route | `POST …/scenes/:sceneId/generate-image` → `enqueueSceneImage` → `SCENE_IMAGE` |
| Provider | `openai.image.provider.ts` when image default is openai; 1280×720; timeout `OPENAI_IMAGE_TIMEOUT_MS = 120_000` |
| Storage | `users/${userId}/videos/${videoId}/scenes/${sceneId}-image.${ext}` → `imageAssetId` |
| Credits | `CREDIT_COST_SCENE_IMAGE` default **2**; refund on failure |
| Ownership gap | `requireOwnedVideo(videoId)` only — **does not** verify `sceneId` belongs to that video before debit (unlike `updateScene`) |
| Retries | Worker `failJob(..., false)` — **no auto-retry**; re-run orphans prior assets |

### 6.3 Scene speech / narration — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Route | `POST …/generate-audio` → `enqueueSceneAudio` → `SCENE_AUDIO` → `processSceneAudio` |
| Voice | `assertSpeechVoiceCompatibleWithProvider` rejects non-builtin when speech=`openai` |
| Validation | OpenAI returns MP3/`audio/mpeg`; pipeline validates via **duration probe**, not a dedicated MP3 parser |
| Persist | `audioAssetId`, `durationSec` |
| Credits | `CREDIT_COST_SCENE_AUDIO` default **1** |
| Ownership | Same scene↔video binding gap as images |

### 6.4 Assets — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Providers | `createStorageProvider()` — local or S3 |
| Isolation | User/video/scene key pattern; `GeneratedAsset.userId` |
| Download | `GET /api/videos/:id/download`; `GET /api/uploads/:id` (owner) |
| Cleanup risk | `deleteVideo` cascades DB scenes/renders but **does not** delete `GeneratedAsset`/blobs; regenerations overwrite FKs and orphan prior files |

### 6.5 Background jobs — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Model | `BackgroundJob` with `attemptCount`, `maxAttempts` (default 3), optional unique `idempotencyKey` |
| Claim | `QUEUED` → `RUNNING`; filter `attemptCount < 3` **hardcoded** |
| Retry | **Disabled in practice** — `worker.ts` always `failJob(..., false)` |
| Batch | `processBatchSceneAssets`: sequential image→audio; failures collected; job can still **SUCCEEDED** |
| Idempotency | Only analyze sets a (time-based) key; script/image/audio/batch/render **omit** keys |
| Crash recovery | In-flight `RUNNING` not auto-requeued by inspected code |

### 6.6 FFmpeg — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Gate | `enqueueRender` rejects incomplete scenes (missing image or audio) |
| Encode | Still + audio, `-shortest`, scale/pad 1280×720; concat MP4; `ftyp` check |
| Temp | `mkdtemp` + `finally` recursive delete |
| Credits | `CREDIT_COST_VIDEO_RENDER` default **5**; refund on processor failure |
| Timeout | **No** FFmpeg child-process timeout in `ffmpeg.renderer.ts` |

### 6.7 Frontend Video Studio — READY WITH LIMITATIONS

| Topic | Evidence pack finding |
|-------|------------------------|
| Stages | Analyse, script, edit, Generate all, Render, Download, jobs, Retry failed assets |
| Per-scene API | Backend exists; **FE client has no** `generate-image` / `generate-audio` helpers (`apps/web/src/services/videos.ts`) |
| Render gating | Button **always enabled**; incomplete videos fail on API 400 |
| Polling | Video 2.5s / jobs 2s |
| Create default | Fixed `sceneCount: 5` |

---

## 7. Credit debit / refund table

Costs from `apps/api/src/config/env.ts` defaults (also reflected in root `.env.example` patterns). These are **configured application credit costs**, not commercial OpenAI pricing.

| Operation | Configured credit cost | Debit point | Refund condition | Duplicate-charge risk |
|-----------|----------------------:|-------------|------------------|----------------------|
| Video script | **2** (`CREDIT_COST_VIDEO_SCRIPT`) | `enqueueScript` before job | `processScriptGeneration` catch | **High** — UUID `referenceId`, no idempotency key |
| Scene image (single) | **2** (`CREDIT_COST_SCENE_IMAGE`) | `enqueueSceneImage` before job | `processSceneImage` catch | **High** |
| Scene audio (single) | **1** (`CREDIT_COST_SCENE_AUDIO`) | `enqueueSceneAudio` before job | `processSceneAudio` catch | **High** |
| Batch scene image | **2** each | Inside `processBatchSceneAssets` before each image | Per-call `processSceneImage` catch | **High** — re-run Generate all / retry |
| Batch scene audio | **1** each | Inside batch before each audio | Per-call `processSceneAudio` catch | **High** |
| Video render | **5** (`CREDIT_COST_VIDEO_RENDER`) | `enqueueRender` before job | `processVideoRender` catch | **High** — no idempotency; incomplete blocked at API |

**Additional financial notes (implemented):**

- Charges occur **before** external provider calls (app ledger refunds on processor failure; **provider spend is not refundable** if the provider succeeds and a later storage/DB step fails — app credits still refund in catch).
- Refunds use `referenceId: refund:${debitTransactionId}` but `CreditTransaction.referenceId` is **indexed, not unique** — double-refund attempts are not schema-blocked (**medium** risk).
- Worker does not auto-retry paid providers (reduces silent double network spend; increases manual re-click which **does** re-debit).
- Product analysis uses a job; evidence pack did not identify a dedicated `CREDIT_COST_*` for analyze → treat analyze as **not billed** at ledger level unless separately confirmed (**NOT VERIFIED** as a billable line here).

### Five-scene default cost estimate (labelled ESTIMATE)

Frontend create uses **5 scenes**. Using **default** credit costs only:

| Line item | Calculation | Credits |
|-----------|-------------|--------:|
| Script | 1 × 2 | 2 |
| Scene images | 5 × 2 | 10 |
| Scene audio | 5 × 1 | 5 |
| Render | 1 × 5 | 5 |
| **Total (estimate)** | | **22** |

**This is an ESTIMATE** for a successful one-pass 5-scene run with no retries, no duplicate clicks, and no failed/refunded attempts. It excludes product-analysis ledger cost (none identified), OpenAI cash spend, and any re-generation. Retries or “Generate all” re-runs can increase credit burn linearly.

---

## 8. Findings by severity (with exact sources)

| ID | Severity | Finding | Source files / functions |
|----|----------|---------|--------------------------|
| H1 | **High** | Scene image/audio enqueue does not bind `sceneId` to owned `videoId` before debit | `enqueueSceneImage`, `enqueueSceneAudio` in `apps/api/src/modules/videos/video.service.ts` |
| H2 | **High** | Processors do not assert `scene.videoProjectId === payload.videoProjectId` | `processSceneImage`, `processSceneAudio` in `video.service.ts` |
| H3 | **High** | Paid video jobs lack stable `idempotencyKey`; debits use `randomUUID()` reference ids | `enqueueScript`, `enqueueSceneImage`, `enqueueSceneAudio`, `enqueueGenerateAll`, `enqueueRender`; `enqueueJob` in `job.service.ts` |
| H4 | **High** | Batch job can **SUCCEEDED** while collecting partial asset failures; project may remain `GENERATING_ASSETS` | `processBatchSceneAssets` in `video.service.ts` |
| H5 | **High** | Manual retry / Generate all re-debits even when prior assets exist | Batch + single enqueue paths in `video.service.ts` |
| M1 | **Medium** | `deleteScene` deletes by `sceneId` only after video ownership check (does not verify scene belongs to that video) | `deleteScene` in `video.service.ts` |
| M2 | **Medium** | No FFmpeg child-process timeout — hung encode can pin worker | `run` / `spawn` in `apps/api/src/services/rendering/ffmpeg.renderer.ts` |
| M3 | **Medium** | Video delete / regeneration leaves storage and `GeneratedAsset` orphans | `deleteVideo`; regenerate paths in `processSceneImage` / `processSceneAudio` |
| M4 | **Medium** | Worker retries disabled despite `maxAttempts`; claim filter hardcodes `attemptCount < 3` | `apps/api/src/services/jobs/worker.ts`; `failJob` in `job.service.ts` |
| M5 | **Medium** | Refund `referenceId` not uniquely constrained | `CreditTransaction` in Prisma schema; refund calls in processors |
| M6 | **Medium** | `RUNNING` jobs not recovered after worker crash | Worker / job service (no reaper found in evidence pack) |
| L1 | **Low–Med** | FE does not disable Render for incomplete scenes | `apps/web/src/pages/video-studio-page.tsx` |
| L2 | **Low** | FE has no per-scene generate-image/audio client helpers | `apps/web/src/services/videos.ts` |
| L3 | **Low** | No video-specific rate limiter (global/auth only) | `apps/api/src/app.ts` |
| L4 | **Low** | `CANCELLED` job status unused for video paths | `BackgroundJob` status enum / video enqueue paths |
| P1 | **Positive** | Product URL SSRF protections | `apps/api/src/utils/ssrf.ts`; analyze/create |
| P2 | **Positive** | Local storage path traversal rejected | `LocalStorageProvider.assertSafeKey` |
| P3 | **Positive** | Download ownership checks | video download / uploads routes |
| C1 | **Critical (verification)** | No documented Level 4/5 live E2E | Prior reports + this audit |
| C2 | **High (verification)** | Missing dedicated finals for claimed 4.2 / 4.4 / 4.7 / app scene-image live | Docs inventory |

---

## 9. Explained reliability / security gaps

### 9.1 Scene ownership gap

`updateScene` binds scene to video. `enqueueSceneImage` / `enqueueSceneAudio` only call `requireOwnedVideo(videoId)`, then debit and enqueue using the raw `sceneId`. Processors load the scene and video separately **without** asserting `scene.videoProjectId === payload.videoProjectId`. A mismatched `sceneId` can therefore debit the caller and operate on a scene outside the path’s video. `deleteScene` similarly deletes `where: { id: sceneId }` after video ownership check only.

### 9.2 Missing idempotency

`enqueueJob` supports unique `idempotencyKey`, but script / image / audio / batch / render omit it. Debit `referenceId` values embed `randomUUID()`, so double-clicks create multiple debits and jobs. Analyze uses a time-based key (`video-analyze:${videoId}:${Date.now()}`), which is also not stable idempotency.

### 9.3 Disabled retries

`BackgroundJob.maxAttempts` defaults to 3 and `failJob` can re-queue when `retry === true`, but the worker always calls `failJob(job.id, message, false)`. Automatic retries never run. Claim logic also hardcodes `attemptCount < 3` rather than reading `maxAttempts`.

### 9.4 Misleading batch success status

`processBatchSceneAssets` pushes per-scene failures into `failures[]` and does **not** throw. The batch job typically completes as **SUCCEEDED** even when some images/audio failed. Project status becomes `READY_TO_RENDER` only if all scenes have both assets; otherwise it may stay `GENERATING_ASSETS` or move to `SCENES_READY`. Users can read “job succeeded” while assets remain incomplete and render remains blocked.

### 9.5 FFmpeg timeout absence

OpenAI image (120s) and speech (60s) have timeouts; product fetch uses `PRODUCT_FETCH_TIMEOUT_MS`. FFmpeg `spawn` in `ffmpeg.renderer.ts` has **no** process timeout. A hung encode can occupy the worker indefinitely while a render debit has already been taken (refund only if the processor eventually fails/throws).

### 9.6 Incomplete frontend render gating

The API correctly rejects render when any scene lacks image or audio. The Video Studio Render control remains enabled regardless. Incomplete projects surface as API 400 after click rather than a disabled control. Scene rows only display `img ✓/… · audio ✓/…` indicators.

### 9.7 Asset cleanup risks

Regenerating image/audio updates the scene FK to a new `GeneratedAsset` and does not delete the previous asset row or storage object. `deleteVideo` removes the project (cascade scenes/renders) but does **not** purge `GeneratedAsset` records or blobs. Over time this leaks storage and leaves orphan ledger-linked assets.

---

## 10. Proposed next milestone — Phase 6.1 reliability / security hardening

**Phase 6.1** should be a **non-paid** hardening milestone. It is the recommended prerequisite before any controlled live multi-provider E2E.

Suggested Phase 6.1 scope (authorization not granted by this audit):

1. Bind `sceneId` + `videoProjectId` on enqueue, process, and delete paths before debit/mutate.  
2. Add stable `idempotencyKey`s for script / scene image / scene audio / batch / render; skip or no-op when target asset already READY (policy TBD).  
3. Fix batch completion semantics — fail or partially-fail the job when `failures.length > 0`; surface failures clearly to FE.  
4. Add FFmpeg child-process timeout + fail/refund path.  
5. Gate FE Render unless all scenes have image + audio; optionally wire per-scene generate clients.  
6. Define asset cleanup on regenerate and video delete (DB + storage).  
7. Align worker retry policy with product intent (either honor `maxAttempts` safely for non-paid steps only, or document permanent no-retry and use `maxAttempts` consistently).  
8. Consider unique refund `referenceId` semantics / constraint.

**After Phase 6.1**, separately approved milestones could include:

- Test-provider complete-pipeline assertion upgrades (still non-paid).  
- Controlled **single-video** live verification with a hard paid-call budget.  
- Controlled **multi-scene** live verification (higher spend) — only after single-video live passes.

**Do not execute paid live E2E without separate explicit approval.**

---

## 11. Limitations and unverified items

- Full single-video live OpenAI Images + OpenAI Speech + FFmpeg — **NOT VERIFIED**.  
- Full **multi-scene** live pipeline — **NOT VERIFIED**.  
- Dedicated `PHASE4_2` / `PHASE4_4` / `PHASE4_7` report files — **unavailable**; secondary LIVE claims not independently confirmed in this audit.  
- Phase 4.6 / 4.8 gated image lives — prepared in-repo but **not executed** in those phases’ reports.  
- Product-analysis as a billable credit line — **NOT VERIFIED** (no dedicated `CREDIT_COST_*` in env schema for analyze).  
- Running-process env / in-memory registry introspection — out of scope; see Phase 5.5 (**NOT VERIFIED** there).  
- Production deployment configuration — **NOT VERIFIED**.  
- Creatomate renderer path — present but not the audited default path.  
- Any automated or live test execution during this audit — **none**.  
- OpenAI cash cost / token usage for a full video — **NOT VERIFIED** (app credit estimate only).  
- Evidence pack statements marked behaviorally implemented were accepted; this audit did not mutate or re-instrument code to re-prove them.

---

## 12. Final readiness verdict

| Question | Verdict |
|----------|---------|
| Implemented enough to generate a complete video with OpenAI Images + Speech + FFmpeg? | **Yes** (codepaths exist) |
| Provider-level live verification complete for all stages? | **Partial** |
| Single-operation app-level live verification complete? | **Partial** (script yes; others claimed/incomplete) |
| Deterministic local FFmpeg verified? | **Yes** (test assets) |
| Single-scene combined live E2E verified? | **NOT VERIFIED** |
| Multi-scene live pipeline verified? | **NOT VERIFIED** |
| Engineering readiness to plan next work? | **READY WITH LIMITATIONS** |
| Safe to market as proven complete live video? | **No / BLOCKED** until Level 4 evidence exists |

**Overall:** **READY WITH LIMITATIONS** for Phase 6.1 hardening and planning.  
**BLOCKED** for claiming a complete verified live video-generation pipeline.

**Safest next step:** execute **Phase 6.1 reliability/security hardening** (non-paid), then seek separate approval for a minimal controlled live single-video run with a hard paid-call budget.

---

## Appendix A — Key source references (evidence pack)

| Area | Path |
|------|------|
| Video service | `apps/api/src/modules/videos/video.service.ts` |
| Video routes | `apps/api/src/modules/videos/videos.routes.ts` |
| Shared video schema | `packages/shared/src/schemas/videos.ts` |
| Job worker | `apps/api/src/services/jobs/worker.ts` |
| Job service | `apps/api/src/services/jobs/job.service.ts` |
| AI registry | `apps/api/src/services/ai/registry.ts` |
| OpenAI image | `apps/api/src/services/ai/openai.image.provider.ts` |
| OpenAI speech | `apps/api/src/services/ai/openai.speech.provider.ts` |
| Voice guard | `assertSpeechVoiceCompatibleWithProvider` in `voice.service.ts` |
| Audio duration | `apps/api/src/services/rendering/audio-duration.ts` |
| FFmpeg | `apps/api/src/services/rendering/ffmpeg.renderer.ts` |
| Storage | `apps/api/src/services/storage/index.ts` |
| SSRF | `apps/api/src/utils/ssrf.ts` |
| Credits env | `apps/api/src/config/env.ts` |
| Credit ledger | `apps/api/src/modules/credits/credit.service.ts` (`applyCreditTransaction`) |
| FE studio | `apps/web/src/pages/video-studio-page.tsx` |
| FE video API client | `apps/web/src/services/videos.ts` |
| Prisma models | `apps/api/prisma/schema.prisma` (`VideoProject`, `VideoScene`, `BackgroundJob`, `GeneratedAsset`) |

## Appendix B — Relevant non-live tests (listed only; not executed)

| Path | Covers |
|------|--------|
| `apps/api/src/modules/videos/videos.test.ts` | Happy path create→script→batch→render→download; SSRF helpers |
| `apps/api/src/modules/videos/videos.ffmpeg-app.test.ts` | App FFmpeg render/download/credits/refund |
| `apps/api/src/modules/videos/scene-audio-builtin-voice.test.ts` | Builtin passthrough; legacy reject under openai speech |
| `apps/api/src/modules/videos/scene-audio-duration.test.ts` | Duration + refund on unreadable audio |
| `apps/api/src/services/rendering/ffmpeg.renderer.test.ts` | Real MP4 when FFmpeg available |
| `apps/api/src/services/rendering/ffmpeg.provider-formats.test.ts` | PNG + MP3 ingest |
| `e2e/phase3-voice-video.spec.ts` | Playwright voice + video studio with test adapters |

Controlled-live suites (gated; **not executed**):  
`openai.video-script.controlled-live.test.ts`, `openai.scene-image.controlled-live.test.ts`, `openai.scene-audio.controlled-live.test.ts`, plus provider live tests under `apps/api/src/services/ai/`.

---

*End of Phase 6 readiness audit.*
