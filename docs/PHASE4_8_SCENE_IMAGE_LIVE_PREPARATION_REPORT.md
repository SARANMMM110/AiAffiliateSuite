# Phase 4.8 — OpenAI Application-Level Scene Image Verification (Preparation)

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior: Phase 4.6 adapter (**PASS**) · Phase 4.7 provider-level Images controlled live (**PASSED**, operator)  
Pattern mirror: `apps/api/src/services/ai/openai.scene-audio.controlled-live.test.ts`

**Scope:** Prepare one gated app-level scene-image live test.  
**Not executed.** No paid API calls. No provider-default or credit-cost changes. fal/ElevenLabs retained.

---

## 1. Status summary

| Item | Status |
|------|--------|
| App-level scene-image controlled live test created | **PASS** (PREPARED) |
| Live test executed | **NOT VERIFIED** (intentionally not run) |
| Non-live collection / skip when ungated | **PASS** |
| Registry / image unit / credit / full `pnpm test` | **PASS** (see §6) |
| `AI_DEFAULT_IMAGE_PROVIDER` remaining `test` in `.env` | **PASS** |
| Paid Images calls this phase | **None** |
| fal.ai / ElevenLabs adapters | **Retained** |

---

## 2. Application path under test

```text
POST /api/videos/:id/scenes/:sceneId/generate-image
  → requireOwnedVideo
  → debit CREDIT_COST_SCENE_IMAGE (AI_GENERATION, −2 by default)
  → enqueueJob type=SCENE_IMAGE (resourceType=VideoScene)
  → drainJobs / worker → processSceneImage
       → registry.image.generateImage({ prompt, width:1280, height:720 })
       → storage.putObject(…-image.{ext})
       → generatedAsset (IMAGE, userId, mime, providerKey=openai)
       → videoScene.imageAssetId
  → GET /api/uploads/:assetId (owner)
```

Inside the gated test only: `AI_DEFAULT_IMAGE_PROVIDER=openai` via in-process env/registry override. Speech stays on a hard-fail wrapper. No render / batch / audio jobs.

---

## 3. Exact test behavior

| Field | Detail |
|-------|--------|
| File | `apps/api/src/services/ai/openai.scene-image.controlled-live.test.ts` |
| Gate | `RUN_LIVE_AI_TESTS=1` **and** `OPENAI_API_KEY` |
| Auth | Register/login test user; video owned via Prisma `userId` check |
| Fixture | One video with **3** scenes; image generated for **scene[0] only** |
| Prompt | `Simple flat product icon on a plain white background` (PATCH `imagePrompt`) |
| Enqueue | Exactly one `POST …/generate-image` → one `SCENE_IMAGE` job |
| Provider | Registry image key **`openai`**; speech wrapper throws if called |
| Paid calls | **Max 1** OpenAI Images request (wrapped `generateImage`) |
| Storage | Asset `storageKey` under `users/{userId}/videos/{videoId}/scenes/{sceneId}-image.*` |
| MIME | `image/png` \| `image/jpeg` \| `image/webp`; extension via `extensionForMime` |
| Association | `scene.imageAssetId` → owned `generatedAsset` with `providerKey=openai` |
| Job | Poll until `SCENE_IMAGE` status **`SUCCEEDED`** |
| Credits | Balance decreases by **`CREDIT_COST_SCENE_IMAGE` (2)**; one `AI_GENERATION` debit matching “Scene image”; **no REFUND** |
| Isolation | Other scenes have no `imageAssetId`; no `audioAssetId` on any scene; no `SCENE_AUDIO` / `VIDEO_RENDER` / `BATCH_SCENE_ASSETS` jobs |
| Secrets | Response bodies checked with `assertNoSecretLeak` |
| Timeout | 240s test budget (Images can be slower than TTS) |

---

## 4. Expected credit debit / paid-call limit

| Meter | Limit when live-executed |
|-------|--------------------------|
| App credits | **−2** (`CREDIT_COST_SCENE_IMAGE`, unchanged) |
| OpenAI Images API requests | **Exactly 1** |
| OpenAI Speech / text / fal / ElevenLabs | **0** |
| Automatic retries | **None** (single enqueue; wrapper refuses second image call) |

---

## 5. Files created / modified

### Created

| File | Purpose |
|------|---------|
| `apps/api/src/services/ai/openai.scene-image.controlled-live.test.ts` | Gated app-level live test (**not executed**) |
| `docs/PHASE4_8_SCENE_IMAGE_LIVE_PREPARATION_REPORT.md` | This report |

### Modified

| File | Change |
|------|--------|
| *(none)* | Preparation-only; no application source, env defaults, or credit costs changed |

---

## 6. Non-live verification results

Commands run with `RUN_LIVE_AI_TESTS` **unset**:

| Suite | Result |
|-------|--------|
| `openai.scene-image.controlled-live.test.ts` (ungated) | **PASS** — file collected, **1 skipped** |
| `openai.image.provider.test.ts` | **PASS** (18) |
| `registry.selection.test.ts` | **PASS** (10) |
| `credit-hardening.test.ts` | **PASS** (5) |
| Full `pnpm test` | **PASS** — shared 3; api **101 passed / 12 skipped**; web 3 |

Confirmation: with `RUN_LIVE_AI_TESTS` unset, `openai.scene-image.controlled-live.test.ts` is skipped with the other controlled-live suites (12 skipped total in api).

---

## 7. Exact future live command (separate approval only)

```powershell
# Do NOT run without explicit paid-call approval.
# Exactly one OpenAI Images request + 2 app credits.
$env:RUN_LIVE_AI_TESTS="1"
pnpm --filter @aas/api exec vitest run src/services/ai/openai.scene-image.controlled-live.test.ts
Remove-Item Env:RUN_LIVE_AI_TESTS
```

Prerequisites: `OPENAI_API_KEY` present; optional `OPENAI_IMAGE_MODEL` (defaults to `gpt-image-2.5-flare` inside the test). Do **not** flip `AI_DEFAULT_IMAGE_PROVIDER` in `.env`.

---

## 8. Remaining / next after live PASS

1. Record LIVE-VERIFIED evidence for app scene-image path.  
2. Separately approve default cutover: `AI_DEFAULT_IMAGE_PROVIDER=openai`.  
3. Speech default / Voice Studio decisions remain independent.  
4. Do not remove fal/ElevenLabs until post-cutover cleanup approval.

---

## 9. Final classification

| Deliverable | Classification |
|-------------|----------------|
| Scene-image controlled live test prepared | **PASS** |
| Live execution | **NOT VERIFIED** |
| App-level OpenAI scene images end-to-end | **BLOCKED** pending approved live run |
| Provider defaults / credit costs / adapter removal | **PASS** (unchanged / preserved) |
| Paid API calls this phase | **PASS** (none) |
