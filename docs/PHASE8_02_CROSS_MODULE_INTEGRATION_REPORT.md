# Phase 8.2 — Cross-Module Integration Report

Date: 2026-11-11

---

## 1. Authentication integration

| Check | Status |
|-------|--------|
| Session cookie on protected APIs | **PASS** |
| CSRF on mutating routes | **PASS** |
| Public routes separated (`/api/public/*`, `/p/:id`) | **PASS** |
| Frontend `ProtectedRoute` | **PASS** |
| Job payloads carry `userId` from enqueue, not client body | **PASS** |

---

## 2. Credit operation matrix (from `env.ts` / code)

| Module | Operation | Cost env | Debit | Refund on fail | Verification |
|--------|-----------|----------|-------|----------------|--------------|
| AI Writing | Email / description / post / instant page | 1 / 1 / 1 / 1 | Sync before generate | Module-specific | **PASS** (tests + phase2) |
| Voice | Training | 10 | Before job | Job catch | **PARTIAL** (training deferred UI) |
| Voice | Preview | 1 | Before job | Job catch | **PASS** |
| Video | Script | 2 | Before enqueue | Processor catch | **PASS** |
| Video | Scene image | 2 | Before enqueue | Processor catch | **PASS** |
| Video | Scene audio | 1 | Before enqueue | Processor catch | **PASS** |
| Video | Render | 5 | Before enqueue | Processor catch | **PASS** |
| Email | AI assist | 1 | Before assist | Assist catch | **PASS** |

Prices were **not** changed. Double-click mitigation improved via stable in-flight `idempotencyKey`s for video jobs.

---

## 3. Background jobs

| Type | Module | Status |
|------|--------|--------|
| VOICE_* | Voice | **PASS** structure |
| PRODUCT_ANALYSIS / SCRIPT / SCENE_* / BATCH / VIDEO_RENDER | Video | **PASS** with new ownership + timeout |
| EMAIL_SEND / CAMPAIGN_DISPATCH / AUTOMATION_STEP | Email | **PASS** (7.9–7.12) |

Worker colocated in API process (`JOB_WORKER_ENABLED`). One hung job historically could starve others — FFmpeg timeout added. Shared queue: leftover jobs can delay drains (documented flake risk when external worker shares DB).

---

## 4. AI providers

- Registry selects text/image/speech/voice-training.  
- `.env.example` defaults **stub** (fail-closed).  
- `test` adapters for CI; rejected in production NODE_ENV.  
- Test provider ≠ live: **PASS** by configuration.

---

## 5. Storage / assets

- Local storage default; S3 scaffold optional.  
- `GeneratedAsset.userId` ownership on download paths.  
- Cross-user download denied in video FFmpeg app test.  
- Orphan cleanup: **PARTIAL** (no automated sweeper).

---

## 6. Shared package

- Zod schemas consumed by API + web.  
- Builds emit declarations.  
- Opt-in / voice / email schemas aligned.  
- Status: **PASS**

---

## 7. Defects fixed this phase

| Issue | Fix |
|-------|-----|
| Scene enqueue without scene∈video binding | `requireOwnedScene` |
| Processors ignored scene/video mismatch | `assertSceneBelongsToVideo` |
| `deleteScene` by id only | Bind to video |
| Missing video job idempotency | Stable keys; in-flight short-circuit |
| No FFmpeg process timeout | `FFMPEG_RENDER_TIMEOUT_MS` (default 300000) |

---

## 8. Status

**PASS** for integration under local/test providers, with video live-provider E2E still **NOT VERIFIED**.
