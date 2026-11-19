# Phase 3.8 — Write Email Live Integration Verification

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior milestone: `docs/PHASE3_7_OPENAI_CONTROLLED_INTEGRATION_REPORT.md`

## Final verdict

| Layer | Status |
|-------|--------|
| **Write → Email (app API + OpenAI text)** | **LIVE-VERIFIED** |
| Credit debit (`CREDIT_COST_WRITE_EMAIL=1`) | **LIVE-VERIFIED** |
| Persistence (`writeGeneration`) | **LIVE-VERIFIED** |
| Provider registry selection | **TEST-VERIFIED** (runtime registry + env) |
| Security (key not in response; auth required) | **TEST-VERIFIED** / code-reviewed |
| Non-live regression | **TEST-VERIFIED** |
| Controlled Phase 3.7 live suite without opt-in | **TEST-VERIFIED** (skipped) |
| Video scripts / Instant Pages / Speech / Image / Voice clone | **NOT VERIFIED** (out of scope) |
| Gemini / ElevenLabs / fal.ai | **NOT VERIFIED** (not used) |

**Exactly one** live Write Email OpenAI completion was executed. No retries. No additional paid provider calls in this phase after that single request.

---

## 1. Objective and scope

Verify the complete application-level **Write → Email** workflow against the real OpenAI text provider:

- `AI_DEFAULT_TEXT_PROVIDER=openai` only
- Speech / image / voice training remain `test`
- `VIDEO_RENDERER=ffmpeg` preserved
- Real credit debit/refund behavior
- Output returned and saved
- Security controls intact
- Ordinary non-live tests still skip paid calls

This phase does **not** live-verify video scripts, Instant Pages, Speech, image generation, or voice cloning.

---

## 2. Preflight inspection

| Area | Finding |
|------|---------|
| Route | `POST /api/writes/generate` (`writes.routes.ts`), auth + CSRF required |
| Schema | `WriteRequestSchema` discriminated union; EMAIL needs `kind`, `topic` (+ optional audience/tone/links) |
| Service | `generateWriting` → debit → `registry.text.generateText({ maxTokens: 1200 })` → `writeGeneration` row; refund on failure |
| Credit cost | `CREDIT_COST_WRITE_EMAIL=1` |
| UI contract | `apps/web/src/services/writes.ts` → same `/api/writes/generate` |
| OpenAI adapter | `openai.provider.ts` → Chat Completions; usage `prompt_tokens` / `completion_tokens` |
| Phase 3.7 | Controlled direct adapter smoke **LIVE-VERIFIED**; app Write Email was still pending |

Secrets were inspected for presence only; values were never printed.

---

## 3. Provider configuration

Changed **only**:

```env
AI_DEFAULT_TEXT_PROVIDER=openai
```

Preserved:

| Setting | Value |
|---------|-------|
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `test` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `FFMPEG_PATH` | present (unchanged) |
| `OPENAI_MODEL` | `gpt-4o-mini` |

Runtime registry at test time:

| Capability | Provider key |
|------------|--------------|
| Text | `openai` |
| Speech | `test` |
| Image | `test` |
| Voice training | `test` |
| AI registry `video` stub | `stub` (render path uses `VIDEO_RENDERER=ffmpeg`, not this stub) |

`OPENAI_API_KEY`: present server-side.  
`RUN_LIVE_AI_TESTS`: unset for regression.

**Configuration decision after success:** keep `AI_DEFAULT_TEXT_PROVIDER=openai` so the application uses OpenAI for text generation. Other modalities remain on test adapters.

---

## 4. Test account starting balance

Dedicated Phase 3.8 account registered through the normal `POST /api/auth/register` path (receives `INITIAL_CREDITS=100`). No manual ledger inserts. No real-customer account used.

| Field | Value |
|-------|-------|
| Email (masked) | `phase3***@example.com` |
| User id prefix | `c8e2147b` |
| Starting balance | **100** |
| Ledger before | 1 row: `INITIAL_ALLOCATION` +100 |

---

## 5. Exact live request method

| Field | Detail |
|-------|--------|
| Method | Application Write Email API workflow via Express `createApp()` + authenticated agent |
| Endpoint | `POST /api/writes/generate` |
| Auth | Session cookie + `X-CSRF-Token` after register |
| Body | `{ kind: "EMAIL", topic: "<NovaDesk prompt>", audience: "new product trial users", tone: "professional" }` |
| Topic | Write a short, professional welcome email for fictional product **NovaDesk**… |
| Live text calls enforced | Wrapper refused any call after the first |
| Count | **Exactly 1** OpenAI text generation |
| HTTP status | **201** |
| Elapsed | ~4525 ms |
| Evidence artifact | `apps/api/scripts/phase38-live-evidence.json` |
| Driver script | `apps/api/scripts/phase38-live-write-email.mjs` |

This is separate from the Phase 3.7 direct `openai.controlled-live.test.ts` smoke.

---

## 6. OpenAI response evidence

| Field | Result |
|-------|--------|
| HTTP | 201 Created |
| `providerKey` | `openai` |
| `creditCost` | 1 |
| Content length | 1199 chars |
| Contains “NovaDesk” | yes |
| Subject line present | yes (`Subject: Welcome to NovaDesk…`) |
| Provider request id | `chatcmpl-EiexEdKb87LcvqX5rCiDlItSolp3x` |

Content preview (truncated):

> Subject: Welcome to NovaDesk – Your New Work Organization Tool!  
> Dear [User's Name],  
> Welcome to NovaDesk!  
> We are excited to have you on board as a trial user…

---

## 7. Generated output verification

| Check | Status |
|-------|--------|
| Meaningful email body returned in API `data.writing` | **LIVE-VERIFIED** |
| Saved to `writeGeneration` with same content length / `providerKey=openai` | **LIVE-VERIFIED** |
| List/history path unchanged (existing writes API) | code path confirmed; not re-exercised beyond create |

---

## 8. Model and token usage

| Field | Value |
|-------|--------|
| Configured model | `gpt-4o-mini` (`OPENAI_MODEL`) |
| Prompt tokens (`usage.inputUnits`) | **118** |
| Completion tokens (`usage.outputUnits`) | **233** |
| Dollar / invoice cost | **NOT VERIFIED** (not invented; not returned by app API) |

Usage was captured from the provider result inside a one-shot in-process wrapper. The public Write API response does not currently expose token usage fields.

---

## 9. Credit ledger before and after

| Moment | Balance | Notes |
|--------|---------|-------|
| Before | 100 | Initial allocation only |
| After | **99** | Expected 100 − 1 |

New transactions after the request (exactly one):

| Type | Amount | Description |
|------|--------|-------------|
| `AI_GENERATION` | **-1** | AI writing (email) |

| Check | Status |
|-------|--------|
| Exactly one generation debit | **LIVE-VERIFIED** |
| Amount matches `CREDIT_COST_WRITE_EMAIL` | **LIVE-VERIFIED** |
| No duplicate debit | **LIVE-VERIFIED** |
| No unrelated new credit rows | **LIVE-VERIFIED** |
| Refund rows | none (success path) |

---

## 10. Refund verification

Not applicable — generation succeeded. Refund path remains covered by non-live `credit-hardening.test.ts` (**TEST-VERIFIED**), not re-proven live in this phase.

---

## 11. Security verification

| Check | Status |
|-------|--------|
| API key server-side only (`.env` / process env) | **TEST-VERIFIED** |
| API key absent from Write response body | **LIVE-VERIFIED** |
| Authorization / Bearer secrets absent from response | **LIVE-VERIFIED** |
| OpenAI error sanitization (`sk-…` / Bearer scrub) | code-reviewed in `openai.provider.ts` (**TEST-VERIFIED**) |
| Route requires auth (`requireAuth`) | code-reviewed (**TEST-VERIFIED**) |
| Ownership via `userId` on create/list | code-reviewed (**TEST-VERIFIED**) |

No security controls were weakened for this test.

---

## 12. Regression test results

Command (from repo root):

```text
RUN_LIVE_AI_TESTS unset
pnpm --filter @aas/api test
```

| Metric | Count |
|--------|-------|
| Test files passed | **21** |
| Test files skipped | **1** (`openai.controlled-live.test.ts`) |
| Tests passed | **59** |
| Tests skipped | **6** |
| Tests failed | **0** |
| Duration | ~98.17 s |

Controlled live suite: **skipped without opt-in** as required. No other live AI provider tests were executed.

---

## 13. Files changed

| Path | Change |
|------|--------|
| `apps/api/.env` | `AI_DEFAULT_TEXT_PROVIDER=test` → `openai` (other AI defaults / FFmpeg unchanged) |
| `docs/PHASE3_8_WRITE_EMAIL_LIVE_VERIFICATION_REPORT.md` | **Added** (this report) |
| `apps/api/scripts/phase38-live-write-email.mjs` | **Added** (one-shot live driver; not production runtime) |
| `apps/api/scripts/phase38-inspect-users.mjs` | **Added** (preflight account inspection) |
| `apps/api/scripts/phase38-live-evidence.json` | **Added** (sanitized evidence dump) |

No production Write/OpenAI architecture rewrite. No credit-cost changes. No Gemini / Speech / fal / ElevenLabs integrations.

---

## 14. Remaining blockers

| Item | Status |
|------|--------|
| Write Email live OpenAI | **None** — LIVE-VERIFIED |
| Video script live OpenAI | Still **NOT VERIFIED** |
| Instant Pages live text | Still **NOT VERIFIED** |
| Speech / image / voice live providers | Still on **test**; **NOT VERIFIED** |
| Measured USD OpenAI invoice cost | **NOT VERIFIED** (tokens recorded only) |

---

## 15. Final verdict summary

**Write → Email with OpenAI text is LIVE-VERIFIED.**

- One successful `POST /api/writes/generate` (`kind=EMAIL`)
- `providerKey=openai`, model config `gpt-4o-mini`
- Tokens: 118 prompt / 233 completion
- Exactly one credit debit (−1); balance 100 → 99; content saved
- Non-live regression: **59 passed**, **6 skipped**, **0 failed**; controlled live file skipped
- Application text provider remains enabled as **`AI_DEFAULT_TEXT_PROVIDER=openai`**
