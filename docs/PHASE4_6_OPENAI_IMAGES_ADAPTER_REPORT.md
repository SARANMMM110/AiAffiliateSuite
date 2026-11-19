# Phase 4.6 — OpenAI Images Adapter (Milestone 1)

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Basis: `docs/OPENAI_ONLY_MIGRATION_REVIEW.md` (READY FOR IMPLEMENTATION)

**Scope:** Implement OpenAI Images provider + unit/registry tests + gated live **preparation**.  
**Not in scope:** Paid live smoke execution, app-level scene-image live, provider default cutover, fal/ElevenLabs removal, voice cloning.

---

## 1. Status summary

| Item | Status |
|------|--------|
| Baseline `pnpm test` (pre-change) | **PASS** |
| OpenAI Images adapter implementation | **PASS** |
| `OPENAI_IMAGE_MODEL` configuration | **PASS** |
| Registry wiring (`openai` image) | **PASS** |
| Unit tests (mocked fetch) | **PASS** (18) |
| Registry selection tests | **PASS** (10) |
| fal unit tests still green | **PASS** |
| Operator messaging update | **PASS** |
| Gated live test file created | **PASS** |
| Gated live test **executed** | **NOT VERIFIED** (intentionally not run) |
| Live image generation works end-to-end | **NOT VERIFIED** |
| Provider defaults unchanged | **PASS** |
| No paid API calls in this milestone | **PASS** |
| fal.ai / ElevenLabs adapters retained | **PASS** |
| Full regression `pnpm test` (post-change) | **PASS** (101 passed, 11 skipped) |
| App-level scene-image live / default cutover | **BLOCKED** (requires separate approval) |

---

## 2. Files created and modified

### Created

| File | Purpose |
|------|---------|
| `apps/api/src/services/ai/openai.image.provider.ts` | OpenAI Images adapter |
| `apps/api/src/services/ai/openai.image.provider.test.ts` | Mocked unit tests |
| `apps/api/src/services/ai/openai.image.controlled-live.test.ts` | Gated live smoke (**prepared only**) |
| `docs/PHASE4_6_OPENAI_IMAGES_ADAPTER_REPORT.md` | This report |

### Modified

| File | Change |
|------|--------|
| `apps/api/src/services/ai/registry.ts` | Wire `createOpenAIImageProvider()` for `AI_DEFAULT_IMAGE_PROVIDER=openai` |
| `apps/api/src/services/ai/registry.selection.test.ts` | Add openai/fal/test image + speech selection cases |
| `apps/api/src/config/env.ts` | Add `OPENAI_IMAGE_MODEL` (default `gpt-image-2.5-flare`) |
| `.env.example` | Document `OPENAI_IMAGE_MODEL` |
| `apps/api/src/services/ai/provider-messages.ts` | Image NOT_CONFIGURED → OpenAI-first, fal optional |
| `apps/api/src/modules/videos/video.service.ts` | Scene-image NOT_CONFIGURED messaging |

### Not modified (intentionally)

- Local `apps/api/.env` provider defaults  
- Credit costs  
- FFmpeg / speech / voice-training defaults  
- `fal.image.provider.ts`, `elevenlabs.provider.ts`  
- Scene-image job processing logic (beyond operator message)

---

## 3. Adapter architecture

```text
AI_DEFAULT_IMAGE_PROVIDER=openai
  → createOpenAIImageProvider()
  → POST https://api.openai.com/v1/images/generations
  → Authorization: Bearer $OPENAI_API_KEY
  → body: { model, prompt, n:1, size, output_format:"png", quality:"medium" }
  → response data[0].b64_json → Buffer
  → ImageGenerationResult { mimeType, bytes, storageKeyHint, usage }
```

- **Auth:** existing server-side `OPENAI_API_KEY` only (no second key).  
- **Response:** GPT Image models always return base64; legacy `response_format` is **not** sent.  
- **No URL download / SSRF path** for the happy path.  
- **`isConfigured()`:** `Boolean(OPENAI_API_KEY.trim())` — same pattern as text/speech OpenAI adapters.  
- **Interface:** existing `ImageGenerationProvider` / `ImageGenerationResult` unchanged.

---

## 4. Model and size mapping

| Setting | Value |
|---------|-------|
| Default model | `gpt-image-2.5-flare` (current official Images docs; `gpt-image-1` shut down Oct 23, 2026) |
| Env override | `OPENAI_IMAGE_MODEL` |
| Output format | `png` → MIME detected from magic bytes (`image/png` / jpeg / webp) |
| Scene request | `processSceneImage` still asks `1280×720` |

**Size mapping (`mapOpenAIImageSize`):**

| Input | Model class | Result |
|-------|-------------|--------|
| `1280×720` | `gpt-image-2*` (incl. 2.5-flare) | `1280x720` (divisible by 16; within aspect limits) |
| Missing dims | any | `1536x1024` |
| Landscape on non-arbitrary models (e.g. `gpt-image-1.5`) | standard enum | nearest of `1024x1024` / `1536x1024` / `1024x1536` |
| Non-multiple of 16 on `gpt-image-2*` | snap | nearest multiples of 16 |

---

## 5. API error handling

| Condition | Behavior |
|-----------|----------|
| Missing `OPENAI_API_KEY` | `NOT_CONFIGURED` |
| Empty prompt | `VALIDATION_ERROR` |
| HTTP 400 | Scrubbed `PROVIDER_ERROR` |
| HTTP 401/403 | Auth failure message (no key echo) |
| HTTP 429 | Rate-limit message |
| HTTP 5xx | Upstream error |
| Timeout (120s AbortController) | Timed-out `PROVIDER_ERROR` |
| Invalid JSON | Rejected |
| Missing `b64_json` | Rejected (URL-only responses not accepted) |
| Empty / non-image bytes | Rejected via size + magic-byte checks |
| Secrets in error bodies | Scrubbed (`sk-…`, Bearer, configured key) |

---

## 6. Test results

### Baseline (before changes)

| Suite | Result |
|-------|--------|
| `pnpm test` | **PASS** (shared 3, api 76 + 10 skipped, web 3) |
| `registry.selection.test.ts` | **PASS** (3) |
| `credit-hardening.test.ts` | **PASS** (5) |
| `ffmpeg.provider-formats.test.ts` | **PASS** (1) |

### After implementation

| Suite | Result |
|-------|--------|
| `openai.image.provider.test.ts` | **PASS** (18) |
| `registry.selection.test.ts` | **PASS** (10) |
| `fal.image.provider.test.ts` | **PASS** (5) |
| `pnpm test` full | **PASS** — 101 passed, **11 skipped** (all controlled-live, including new Images live) |

Controlled-live suites remain **skipped** when `RUN_LIVE_AI_TESTS` is unset.

---

## 7. Provider defaults — before vs after

| Variable | Before | After |
|----------|--------|-------|
| `AI_DEFAULT_TEXT_PROVIDER` (local `.env`) | `openai` | **unchanged** |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` | **unchanged** |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` | **unchanged** |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | **unchanged** |
| `VIDEO_RENDERER` | `ffmpeg` | **unchanged** |
| Schema AI defaults | `stub` | **unchanged** |
| `OPENAI_IMAGE_MODEL` | *(absent)* | Schema/example default `gpt-image-2.5-flare` (not written into local `.env`) |

Selecting `AI_DEFAULT_IMAGE_PROVIDER=openai` now resolves a **real** adapter (previously a not-implemented stub). Defaults were **not** flipped.

---

## 8. Confirmations

- **No paid API calls** were made in this milestone.  
- **No fal.ai or ElevenLabs adapters removed.**  
- **No credit-cost or FFmpeg changes.**  
- **Live image generation is NOT claimed.** Gated file exists but was not executed.

---

## 9. Remaining limitations

1. Image generation is still on the **`test`** provider at runtime until an approved cutover.  
2. Live OpenAI Images smoke is **PREPARED**, not LIVE-VERIFIED.  
3. App-level scene-image job with OpenAI is **not** verified yet.  
4. `referenceImageKey` / Images edits API still unwired (same as fal path).  
5. Voice cloning / ElevenLabs training unchanged and deferred.  
6. Model availability/pricing can change — keep `OPENAI_IMAGE_MODEL` configurable.

---

## 10. Exact next steps (separate approval)

After explicit approval for a **single paid Images call**:

```powershell
# Do NOT run without approval. Exactly one Images request.
$env:RUN_LIVE_AI_TESTS="1"
pnpm --filter @aas/api exec vitest run src/services/ai/openai.image.controlled-live.test.ts
Remove-Item Env:RUN_LIVE_AI_TESTS
```

Then (later milestones, still separately approved):

1. Optional app-level scene-image controlled live.  
2. Flip `AI_DEFAULT_IMAGE_PROVIDER=openai` only after LIVE-VERIFIED.  
3. Speech default / Voice Studio decisions remain outside Milestone 1.

---

## 11. Final classification

| Deliverable | Classification |
|-------------|----------------|
| Milestone 1 OpenAI Images adapter | **PASS** |
| Unit + registry + regression | **PASS** |
| Gated live test prepared | **PASS** |
| Gated live test executed | **NOT VERIFIED** |
| Production/runtime image via OpenAI | **NOT VERIFIED** / **BLOCKED** pending live approval + cutover |
| fal/ElevenLabs removal | **NOT VERIFIED** (correctly deferred) |
