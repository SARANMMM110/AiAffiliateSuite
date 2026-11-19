# Phase 3.9 — OpenAI Text Workflow Expansion (Preparation)

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior milestone: `docs/PHASE3_8_WRITE_EMAIL_LIVE_VERIFICATION_REPORT.md`

## 1. Executive summary

| Workflow | Live status | Prep status |
|----------|-------------|-------------|
| Write → Email | **LIVE-VERIFIED** (Phase 3.8) | Unchanged — **not repeated** |
| Write → Description | **NOT VERIFIED** | **PREPARED** |
| Write → Post | **NOT VERIFIED** | **PREPARED** |
| Instant Page AI | **NOT VERIFIED** | **PREPARED** |
| Video Script | **NOT VERIFIED** | **PREPARED** |

This phase **inspected** implementation, **preserved** verified provider config, **prepared** four gated controlled live-test entries, and ran **non-live** regression only.

**No live / paid API calls occurred in Phase 3.9.**  
`RUN_LIVE_AI_TESTS` was **not** set. OpenAI / Gemini / ElevenLabs / fal.ai were **not** invoked.

---

## 2. Four workflow implementation findings

### 2.1 Write → Description

| Item | Detail |
|------|--------|
| Endpoint | `POST /api/writes/generate` |
| Auth | Session + CSRF (`requireAuth`) |
| Schema | `WriteDescriptionSchema`: `kind: "DESCRIPTION"`, `productName` (required), optional `features`, `audience`, `affiliateLink` |
| Service | `generateWriting` → `getAIRegistry().text.generateText` |
| Provider | `AI_DEFAULT_TEXT_PROVIDER` → OpenAI when `openai` |
| Model | `OPENAI_MODEL` (default / current: `gpt-4o-mini`) |
| maxTokens | **1200** |
| Credit cost | **`CREDIT_COST_WRITE_DESCRIPTION=1`** |
| Debit | Before generation (`AI_GENERATION`, −cost) |
| Refund | On generation failure (`REFUND` with `refundOf`) |
| Persist | `writeGeneration` row (`kind`, `content`, `providerKey`, `creditCost`, …) |
| Existing tests | `writes.test.ts` (EMAIL path); `credit-hardening.test.ts` successful DESCRIPTION debit (**TEST-VERIFIED**) |
| Blockers | None for controlled live |

### 2.2 Write → Post

| Item | Detail |
|------|--------|
| Endpoint | `POST /api/writes/generate` |
| Schema | `WritePostSchema`: `kind: "POST"`, `topic` (required), `platform` enum default `generic`, optional `affiliateLink` |
| Service / provider / model | Same as Description (`generateWriting` / registry text / `OPENAI_MODEL`) |
| maxTokens | **1200** |
| Credit cost | **`CREDIT_COST_WRITE_POST=1`** |
| Debit / refund / persist | Same write pipeline |
| Existing tests | Refund-on-fail uses `kind: "POST"` in `credit-hardening.test.ts` (**TEST-VERIFIED** refund path) |
| Blockers | None for controlled live |

### 2.3 Instant Page AI

| Item | Detail |
|------|--------|
| Endpoint | `POST /api/pages/instant` |
| Schema | `InstantPageSchema`: `productUrl`, `affiliateLink`, optional `title` |
| Service | `createInstantPage` → `extractProductFromUrl` → `enhanceWithAI` → `landingPage.create` |
| AI call | `registry.text.generateText` with JSON copy keys; **maxTokens: 900** |
| Credit cost | **`CREDIT_COST_INSTANT_PAGE=1`** |
| Debit | Up front (`Instant page generation`) |
| Refund | Only if `createInstantPage` **throws** after debit (e.g. extraction hard failure). Soft AI failures are noted and **do not refund** (page still created from extracted metadata). |
| Persist | `landingPage` with `document`, `aiEnhanced`, `extractionNotes`, `sourceProductUrl` |
| Response | `{ page, creditCost, creditTransactionId, notes }` — **no `providerKey` field** (verify via one-shot wrapper + `aiEnhanced`) |
| Existing tests | `pages.test.ts` instant path with stubbed product HTML (**TEST-VERIFIED** non-live) |
| Blockers / notes | Live prep stubs product HTML and passes through `api.openai.com` so only **one** OpenAI call is live |

### 2.4 Video Script

| Item | Detail |
|------|--------|
| Enqueue endpoint | `POST /api/videos/:id/script` → **202** `{ jobId, status }` |
| Prerequisites | Video project exists; `productSummary` or `productName` required (seed via `PATCH /api/videos/:id` — avoids live product fetch) |
| Create constraints | `sceneCount` min **3** max 12 (still **one** text completion for script) |
| Worker | `processScriptGeneration` (drain via `drainJobs` when `JOB_WORKER_ENABLED=false`) |
| AI call | `registry.text.generateText`; **maxTokens: 2000**; expects JSON script + scenes |
| Credit cost | **`CREDIT_COST_VIDEO_SCRIPT=2`** |
| Debit | At **enqueue** time (before job runs) |
| Refund | If job fails after debit (`Refund: video script failed`) |
| Persist | `videoProject.script`, scene narration/title/imagePrompt; status `SCRIPT_READY` |
| Existing tests | `videos.test.ts` script step with test text provider (**TEST-VERIFIED** non-live) |
| Blockers / safety | Live entry must **not** call `/generate-all`, `/render`, speech, or image |

---

## 3. Actual API routes and request contracts

```http
POST /api/writes/generate
Content-Type: application/json
X-CSRF-Token: <csrf>

# Description
{ "kind": "DESCRIPTION", "productName": "NovaDesk", "features": "...", "audience": "..." }

# Post
{ "kind": "POST", "topic": "...", "platform": "linkedin" }
```

```http
POST /api/pages/instant
{ "productUrl": "https://example.com/...", "affiliateLink": "https://example.com/aff/...", "title": "optional" }
```

```http
POST /api/videos
{ "title": "...", "productUrl": "https://example.com/...", "sceneCount": 3 }

PATCH /api/videos/:id
{ "productName": "NovaDesk", "productSummary": "Title: ...\n\nDescription: ..." }

POST /api/videos/:id/script
# empty body; returns 202 job acceptance
```

Write Email contract remains as Phase 3.8; **not re-executed**.

---

## 4. Provider selection evidence

Preserved in `apps/api/.env` (unchanged this phase except confirmation):

| Setting | Value | Status |
|---------|-------|--------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` | Preserved |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` | Preserved |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` | Preserved |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | Preserved |
| `VIDEO_RENDERER` | `ffmpeg` | Preserved |
| `FFMPEG_PATH` | existing full path | Preserved |
| `OPENAI_MODEL` | `gpt-4o-mini` | Preserved |

Registry resolution: `registry.ts` maps text `openai` → `createOpenAITextProvider()`; speech/image/voice `test` adapters remain.  
Vitest `setup.ts` still forces **test** providers for ordinary non-live suites. Live entries explicitly re-activate OpenAI text only when opted in.

---

## 5. Model and token limits

| Workflow | Model config | maxTokens in code |
|----------|--------------|-------------------|
| Write Description | `OPENAI_MODEL` (`gpt-4o-mini`) | 1200 |
| Write Post | same | 1200 |
| Instant Page AI | same | 900 |
| Video Script | same | 2000 |
| Write Email (prior) | same | 1200 |

---

## 6. Credit costs (configured — not invented)

| Workflow | Env key | Configured cost |
|----------|---------|-----------------|
| Write Email (prior LIVE-VERIFIED) | `CREDIT_COST_WRITE_EMAIL` | **1** |
| Write Description | `CREDIT_COST_WRITE_DESCRIPTION` | **1** |
| Write Post | `CREDIT_COST_WRITE_POST` | **1** |
| Instant Page | `CREDIT_COST_INSTANT_PAGE` | **1** |
| Video Script | `CREDIT_COST_VIDEO_SCRIPT` | **2** |

No pricing or credit-cost changes were made.

---

## 7. Persistence behavior

| Workflow | Persisted entity | Key fields |
|----------|------------------|------------|
| Write Description / Post | `writeGeneration` | `kind`, `content`, `providerKey`, `creditCost`, `creditTransactionId` |
| Instant Page | `landingPage` | `document`, `aiEnhanced`, `extractionNotes`, `sourceProductUrl` |
| Video Script | `videoProject` + `videoScene` | `script`, scene narration / prompts, `status=SCRIPT_READY` |

---

## 8. Refund handling

| Workflow | Live refund | Non-live coverage |
|----------|-------------|-------------------|
| Write Description / Post | Hard AI failure → refund | **TEST-VERIFIED** (`credit-hardening` failing provider on POST) |
| Instant Page | Soft AI skip → **no refund**; hard throw after debit → refund | Instant success path **TEST-VERIFIED**; soft-fail semantics documented |
| Video Script | Job failure → refund | Script success path **TEST-VERIFIED** with test provider; refund path present in `processScriptGeneration` |

Prepared live entries assert **no REFUND** on the success path only. They do **not** intentionally fail live OpenAI to prove refund.

---

## 9. Prepared live-test entries

Shared helper: `apps/api/src/services/ai/controlled-live.helpers.ts`

| # | File | Gate | Max live text calls |
|---|------|------|---------------------|
| 1 | `openai.write-description.controlled-live.test.ts` | `RUN_LIVE_AI_TESTS=1` | 1 |
| 2 | `openai.write-post.controlled-live.test.ts` | `RUN_LIVE_AI_TESTS=1` | 1 |
| 3 | `openai.instant-page.controlled-live.test.ts` | `RUN_LIVE_AI_TESTS=1` | 1 |
| 4 | `openai.video-script.controlled-live.test.ts` | `RUN_LIVE_AI_TESTS=1` | 1 |

Each entry:

- Skips unless opted in
- Registers a dedicated test user
- Forces registry text=`openai`, others=`test`
- One-shot wrapper refuses a second `generateText`
- Captures usage metadata when returned
- Checks output, persistence, exact debit
- Asserts no API-key / Bearer leak in responses
- Does **not** include Write Email

Phase 3.7 file `openai.controlled-live.test.ts` remains gated and was skipped in regression.

---

## 10. Regression results

```text
RUN_LIVE_AI_TESTS=unset
pnpm --filter @aas/api test
```

| Metric | Count |
|--------|-------|
| Test files passed | **21** |
| Test files skipped | **5** (Phase 3.7 + four Phase 3.9 live files) |
| Tests passed | **59** |
| Tests skipped | **10** |
| Tests failed | **0** |

Paid API calls during this run: **none**.  
FFmpeg app-level tests still passed (**TEST-VERIFIED** / prior live FFmpeg verification unchanged).  
Phase 3.8 Write Email implementation was **not** modified.

---

## 11. Files changed

| Path | Change |
|------|--------|
| `docs/PHASE3_9_OPENAI_WORKFLOW_EXPANSION_PREPARATION_REPORT.md` | **Added** (this report) |
| `apps/api/src/services/ai/controlled-live.helpers.ts` | **Added** (gated live helpers) |
| `apps/api/src/services/ai/openai.write-description.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `apps/api/src/services/ai/openai.write-post.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `apps/api/src/services/ai/openai.instant-page.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `apps/api/src/services/ai/openai.video-script.controlled-live.test.ts` | **Added** (**PREPARED**) |
| `apps/api/.env` | **Unchanged** (openai text + test speech/image/voice + ffmpeg preserved) |

No production service/route rewrites. No credit-cost edits. No Gemini.

---

## 12. Remaining blockers

| Item | Status |
|------|--------|
| Explicit operator approval before any paid call | **Required** — STOP here |
| Write Description / Post / Instant Page / Video Script live proof | **NOT VERIFIED** until opted-in runs |
| Instant Page soft-AI-fail still charges 1 credit | Behavioral note (not a prep blocker) |
| Video `/generate-all` / speech / image | Out of scope; must stay unused |
| USD invoice cost measurement | **NOT VERIFIED** |

---

## 13. Exact recommended order for controlled live verification

Run **one file per approval**, with `RUN_LIVE_AI_TESTS=1` only for that command, then unset.

1. **Write Description** (cost 1, maxTokens 1200)  
2. **Write Post** (cost 1, maxTokens 1200)  
3. **Instant Page AI** (cost 1, maxTokens 900; product HTML stubbed)  
4. **Video Script** (cost 2, maxTokens 2000; highest token budget — last)

### First controlled live command (after explicit approval)

PowerShell:

```powershell
$env:RUN_LIVE_AI_TESTS="1"
pnpm --filter @aas/api exec vitest run src/services/ai/openai.write-description.controlled-live.test.ts
Remove-Item Env:RUN_LIVE_AI_TESTS -ErrorAction SilentlyContinue
```

Do **not** run the other three live files in the same session unless separately approved.

---

## Status legend used in this report

- **LIVE-VERIFIED** — prior paid/app proof (Write Email only)
- **TEST-VERIFIED** — non-live / mocked automated coverage
- **PREPARED** — gated live entry ready; not executed
- **NOT VERIFIED** — no live proof yet for that workflow
- **BLOCKED** — none for preparation; live execution blocked on approval only
