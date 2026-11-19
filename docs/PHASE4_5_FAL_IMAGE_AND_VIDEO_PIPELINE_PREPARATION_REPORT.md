# Phase 4.5 — fal.ai Image & Full Video Pipeline Preparation

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`

Prior verified milestones (not re-executed live here):

- Phase 3.9 — five OpenAI text workflows **LIVE-VERIFIED**
- Phase 4.2 — OpenAI Speech adapter **LIVE-VERIFIED**
- Phase 4.4 — single-scene OpenAI Speech app path **LIVE-VERIFIED**
- FFmpeg app render with test assets — prior **LIVE/TEST-VERIFIED**
- Scene audio duration + voice preview MIME — **TEST-VERIFIED** (Phase 4.3)

## 1. Executive summary

| Area | Status |
|------|--------|
| fal.ai adapter (`fal-ai/flux/schnell`) | **TEST-VERIFIED** (mocked); **NOT** live-verified |
| Image download SSRF + MIME/size hardening | **Implemented** + **TEST-VERIFIED** |
| Controlled fal live smoke | **PREPARED** (not executed) |
| Full video pipeline with live fal + speech | **NOT VERIFIED** — plan **PREPARED** |
| App defaults (`image` / `speech`) | Remain **`test`** |
| Paid API calls this phase | **None** |
| `FAL_KEY` in `apps/api/.env` | **Absent** — live image smoke **BLOCKED** until key present |

---

## 2. Existing fal.ai implementation audit

| Component | Path | Finding |
|-----------|------|---------|
| Image interface | `services/ai/types.ts` | `generateImage({ prompt, width?, height? })` → bytes + mime |
| fal adapter | `services/ai/fal.image.provider.ts` | Real HTTP client; sync `fal.run` + queue fallback |
| Registry | `AI_DEFAULT_IMAGE_PROVIDER=fal` → `createFalImageProvider()` | Default remains **`test`** |
| Env | `FAL_KEY` (optional), `FAL_IMAGE_MODEL` default `fal-ai/flux/schnell` | Model matches prior FLUX selection |
| Scene image job | `enqueueSceneImage` / `processSceneImage` | Debit → `SCENE_IMAGE` → generate → store → `imageAssetId` |
| Batch | `processBatchSceneAssets` | Per-scene image then audio; partial failures collected |
| MIME → extension | `extensionForMime` | png/jpg/webp |
| Test image adapter | `test.media.provider.ts` | 1×1 PNG |
| Prior live gate | Was in `live-providers.gated.test.ts` | Moved to dedicated controlled file (Phase 4.5) |
| Dedicated unit tests | Were missing | **Added** `fal.image.provider.test.ts` |

### Gaps (adapter exists ≠ production-ready)

| Gap | Detail |
|-----|--------|
| Live proof | fal image **NOT VERIFIED** live |
| `FAL_KEY` | Not present in current `apps/api/.env` |
| Pre-4.5 download safety | Downloaded fal URLs without SSRF/MIME/size checks — **fixed this phase** |
| Dimensions | Not persisted on `ImageGenerationResult` / scene (optional) |
| Queue status semantics | Docs note some failures also surface as `COMPLETED`; adapter still checks `FAILED` |

---

## 3. Official provider documentation findings

Sources (docs only — not live-tested here):

- https://fal.ai/docs/documentation/setting-up/authentication  
- https://fal.ai/docs/documentation/model-apis/inference/queue  
- https://fal.ai/models/fal-ai/flux/schnell/api  

| Topic | Documented | Implemented | Mocked test | Live |
|-------|------------|-------------|-------------|------|
| Auth `Authorization: Key $FAL_KEY` | Yes | Yes | Yes | **NOT VERIFIED** |
| Sync `POST https://fal.run/{model}` | Yes | Yes (preferred) | Yes | **NOT VERIFIED** |
| Queue `queue.fal.run` + poll | Yes | Fallback | Partial | **NOT VERIFIED** |
| Model `fal-ai/flux/schnell` | Yes | Default env | Yes | **NOT VERIFIED** |
| `image_size` enum / `{width,height}` | Yes | Sends size object or `landscape_16_9` | Yes | **NOT VERIFIED** |
| Output `images[].url` + `content_type` | Yes | Downloads URL | Yes | **NOT VERIFIED** |
| Default output jpeg | Yes | Accepts jpeg/png via MIME policy | — | — |

Commercial/licensing: not invented; operators must confirm fal account terms separately. **NOT VERIFIED** here.

---

## 4. Model and configuration findings

| Setting | Value | Action |
|---------|-------|--------|
| `FAL_IMAGE_MODEL` | default **`fal-ai/flux/schnell`** | **Keep** — matches prior project selection + current fal docs |
| Scene request size | `1280×720` in `processSceneImage` | Compatible with custom `{width,height}` |
| Live smoke size | `512×512` (cheaper/smaller) | Prep only |
| Model change | None | No reason to change without evidence |

---

## 5. Image storage and validation

Flow after hardening:

1. fal returns image URL (+ optional `content_type`)
2. `assertSafePublicHttpUrl(url)` — blocks localhost/private DNS (**SSRF**)
3. Download bytes
4. Enforce `UPLOAD_LIMITS.maxBytes` (25 MB)
5. `assertUploadAllowed(mime, size)` — png/jpeg/webp only for images
6. Store `users/{userId}/videos/{videoId}/scenes/{sceneId}-image.{ext}`
7. Link `videoScene.imageAssetId`

Failure before READY asset → refund path in `processSceneImage`.

---

## 6. Credit and refund analysis

| Item | Value |
|------|-------|
| Env | `CREDIT_COST_SCENE_IMAGE` |
| Configured | **2** (unchanged) |
| Debit | At `enqueueSceneImage` (or batch loop before `processSceneImage`) |
| Refund | On `processSceneImage` failure |
| Unit | **Per scene image** |
| Batch partial failure | Continues other scenes; records failure strings |
| Duplicate clicks | New UUID reference each enqueue → separate debits (same pattern as audio) |
| Controlled live image test | **No** app credits (direct adapter) |

App credits ≠ fal USD charges. Provider pricing **not invented**.

---

## 7. Job and retry safety

| Behavior | Detail |
|----------|--------|
| Job type | `SCENE_IMAGE` (`resourceType=VideoScene`) |
| Worker fail | `failJob(..., retry=false)` — no automatic paid retry after handler throw |
| Adapter | Internal queue poll loop (provider-side), not app credit retries |
| Idempotency | No `idempotencyKey` on scene image enqueue |

---

## 8. Security review

| Check | Status |
|-------|--------|
| `FAL_KEY` server-side only | Intended; currently **missing** from `.env` |
| SSRF on fal image URL | **Hardened** this phase (**TEST-VERIFIED**) |
| MIME/size validation | **Hardened** (**TEST-VERIFIED**) |
| Ownership on assets | Existing upload/signed-media tests |
| Error scrub includes FAL_KEY | Improved scrub (**TEST-VERIFIED**) |
| Temp files | fal adapter streams to memory; no durable temp |
| No global image enablement | Preserved |

---

## 9. Controlled live image test preparation

| Field | Detail |
|-------|--------|
| File | `apps/api/src/services/ai/fal.image.controlled-live.test.ts` |
| Gate | `RUN_LIVE_AI_TESTS=1` + `FAL_KEY` |
| Max fal calls | **1** |
| Model | configured / default `fal-ai/flux/schnell` |
| Prompt | Harmless blank-notebook still, no logos/text |
| Asserts | Non-empty image, allowed MIME, extension mapping, no secret leak |
| Credits / speech / render | None |
| Status | **PREPARED** |
| Live execution | **BLOCKED** until `FAL_KEY` is configured + explicit approval |

Duplicate fal live `it` removed from `live-providers.gated.test.ts`.

---

## 10. Full video pipeline architecture

```text
A. Product context
   POST /api/videos → PATCH productSummary (or analyze job PRODUCT_ANALYSIS)
B. Script (OpenAI text)
   POST /api/videos/:id/script → SCRIPT_GENERATION → processScriptGeneration
C. Scene narration
   Stored on videoScene.narrationText (from script JSON / edits)
D. Speech (OpenAI)
   POST …/scenes/:sceneId/generate-audio → SCENE_AUDIO → processSceneAudio
E. Images (fal)
   POST …/scenes/:sceneId/generate-image → SCENE_IMAGE → processSceneImage
   OR POST …/generate-all → BATCH_SCENE_ASSETS (image+audio per scene)
F. Association
   imageAssetId / audioAssetId on scenes
G. Duration
   measureAudioDurationSec after speech (Phase 4.3)
H. Render
   POST …/render → VIDEO_RENDER → FFmpeg (VIDEO_RENDERER=ffmpeg)
I. Storage
   render asset under user prefix
J. Download
   GET …/download — owner only
```

Safe controlled full test is **possible** in architecture with:

- One test user, one video, `sceneCount: 3` (schema minimum)
- Opt-in live speech + fal + openai text
- FFmpeg local (no Creatomate)
- Hard caps on generateText / generateSpeech / generateImage call counts
- Skip `/generate-all` in favor of explicit per-scene calls **or** wrap registry to enforce caps inside batch

**Not executed** in Phase 4.5.

---

## 11. Full pipeline test plan (later milestone — do not run now)

### Suggested order after fal smoke passes

1. Controlled fal image live (`fal.image.controlled-live.test.ts`) — 1 image call  
2. Optional: single-scene fal app path (mirror Phase 4.4 speech) — 1 image + 1 credit debit  
3. Full pipeline gated suite (new file later), e.g. `openai.fal.ffmpeg.pipeline.controlled-live.test.ts`

### Proposed full-pipeline constraints

| Constraint | Value |
|------------|-------|
| Scenes | **3** (minimum) |
| OpenAI text | **1** script call |
| OpenAI speech | **3** (one per scene) |
| fal images | **3** (one per scene) |
| FFmpeg render | **1** local (not a paid AI call) |
| Max paid AI calls | **7** |
| App credits (defaults) | script **2** + audio **1×3** + image **2×3** + render **5** = **16** |
| Must verify | assets owned, all scenes have image+audio, measured `durationSec`, MP4 via FFprobe, owner download OK, stranger rejected, ledger debits, temp cleanup |
| Must not | auto-retry, ElevenLabs, Gemini, extra speech/image calls |

Provider USD charges: record from provider dashboards if available; **do not invent**.

---

## 12. Regression results

```text
RUN_LIVE_AI_TESTS=unset
pnpm test
```

| Package | Passed | Skipped | Failed |
|---------|-------:|--------:|-------:|
| `@aas/shared` | 3 | 0 | 0 |
| `@aas/api` | **76** | **10** | 0 |
| `@aas/web` | 3 | 0 | 0 |
| **Total** | **82** | **10** | **0** |

API: 25 files passed, 8 skipped (controlled-live suites).  
Paid calls: **none**. E2E not part of default `pnpm test`.

---

## 13. Files changed

| Path | Change |
|------|--------|
| `apps/api/src/services/ai/fal.image.provider.ts` | SSRF + MIME/size download hardening; key scrub |
| `apps/api/src/services/ai/fal.image.provider.test.ts` | **Added** unit/safety tests |
| `apps/api/src/services/ai/fal.image.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `apps/api/src/services/ai/live-providers.gated.test.ts` | Removed duplicate fal live `it` |
| `docs/PHASE4_5_FAL_IMAGE_AND_VIDEO_PIPELINE_PREPARATION_REPORT.md` | **Added** |

No provider default changes. No credit-cost changes. No FFmpeg rewrite.

---

## 14. Configuration status

| Setting | Value |
|---------|-------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `FFMPEG_PATH` | existing |
| `OPENAI_MODEL` / TTS | unchanged |
| `FAL_IMAGE_MODEL` | default `fal-ai/flux/schnell` |
| `FAL_KEY` | **not set** in current `.env` |
| `CREDIT_COST_SCENE_IMAGE` | **2** |

fal.ai and OpenAI Speech are **not** enabled globally.

---

## 15. Remaining blockers

| Item | Status |
|------|--------|
| Add server-side `FAL_KEY` | **BLOCKED** for live fal smoke |
| Explicit approval for live fal test | Required after key present |
| fal image LIVE-VERIFIED | **NOT VERIFIED** |
| App-level fal scene image | **NOT VERIFIED** |
| Full live pipeline | **NOT VERIFIED** |
| fal commercial terms / USD cost | Operator responsibility |

---

## 16. Exact next command for future live image test

After `FAL_KEY` is configured in `apps/api/.env` **and** explicit approval:

```powershell
$env:RUN_LIVE_AI_TESTS="1"
pnpm --filter @aas/api exec vitest run src/services/ai/fal.image.controlled-live.test.ts
Remove-Item Env:RUN_LIVE_AI_TESTS -ErrorAction SilentlyContinue
```

Do **not** set `AI_DEFAULT_IMAGE_PROVIDER=fal` until a later enablement milestone.

---

## 17. Recommended next milestone

1. Store `FAL_KEY` server-side (never commit).  
2. Run Phase 4.5 controlled fal live smoke (command above).  
3. If pass: optional Phase 4.6 app-level single-scene fal image (credits + storage), mirroring Speech Phase 4.4.  
4. Only then: gated full pipeline (OpenAI script + OpenAI speech ×3 + fal ×3 + FFmpeg) with hard call caps.

---

## Status legend

- **LIVE-VERIFIED** — prior paid proof (text / speech)  
- **TEST-VERIFIED** — non-live automated coverage  
- **PREPARED** — gated tests/plans ready; not executed  
- **NOT VERIFIED** — no live fal / full pipeline proof  
- **BLOCKED** — missing `FAL_KEY` and/or approval for live image
