# Phase 3.7 — OpenAI Controlled Integration Preparation

Date: 2026-11-10  
Updated: 2026-11-10 (controlled live smoke evidenced by operator)  
Project: `D:\MMM\AI Affiliate`

## Verdict

**Controlled OpenAI text smoke is LIVE-VERIFIED** (provider-level Chat Completions only).

| Layer | Status |
|-------|--------|
| `OPENAI_API_KEY` | Present server-side in `apps/api/.env` |
| Adapter / registry | OpenAI text selectable via `AI_DEFAULT_TEXT_PROVIDER=openai` |
| Current `.env` selection | Still **`test`** for text/speech/image/voice (defaults not switched for app runtime) |
| Live network tests | Require **`RUN_LIVE_AI_TESTS=1`** |
| Ordinary `pnpm test` | **Does not** call paid APIs (controlled suite skipped without opt-in) |
| Speech / image / voice | Remain on **test** adapters; **not** live-verified |
| `VIDEO_RENDERER` | **`ffmpeg`** preserved (unchanged) |
| Gemini | Untouched / not implemented |
| **OpenAI text (controlled smoke)** | **LIVE-VERIFIED** |
| **OpenAI app workflows** (Write UI / video script with live text) | **Not verified** — still pending explicit selection + app-level run |

Phase 4 was **not** started. No additional API calls were made while updating this report. Provider defaults were **not** changed.

---

## Controlled live-test evidence (operator-run)

| Field | Result |
|-------|--------|
| Command | `pnpm --filter @aas/api exec vitest run src/services/ai/openai.controlled-live.test.ts` |
| Opt-in | `RUN_LIVE_AI_TESTS=1` set for that PowerShell session |
| File result | **1 passed** |
| Tests | **1 passed**, **0 failed**, **0 skipped** |
| Case | `CONTROLLED LIVE OpenAI text > smallest gpt-4o-mini completion (maxTokens=16)` |
| Test duration | ~**2,612 ms** |
| Command duration | **4.38 s** |
| Afterward | `RUN_LIVE_AI_TESTS` removed from the session |

**Not captured (do not invent):** token usage counts, dollar cost charged, model response body text.

**Scope of this live proof:** direct OpenAI text adapter call under the controlled Vitest suite only — **not** Write Studio EMAIL, **not** video script generation, **not** OpenAI Speech.

---

## 1. OpenAI text adapter & registry

| Item | Detail |
|------|--------|
| Adapter | `apps/api/src/services/ai/openai.provider.ts` → `POST https://api.openai.com/v1/chat/completions` |
| Model default | `OPENAI_MODEL` / `gpt-4o-mini` |
| Config check | `isConfigured()` ↔ non-empty `OPENAI_API_KEY` |
| Errors | 401/429/5xx sanitized; `sk-…` / Bearer scrubbed |
| Registry | `AI_DEFAULT_TEXT_PROVIDER=openai` → `createOpenAITextProvider()` |

Verified non-network: `registry.selection.test.ts` (OpenAI selected while speech/image/voice stay `test`).

---

## 2. Credential loading

| Check | Result |
|-------|--------|
| Loaded from | `apps/api/.env` via dotenv (`index.ts` / Vitest setup) |
| Frontend | Not exposed (`VITE_*` only) |
| Presence (audit) | `OPENAI_API_KEY=present` (value never printed here) |

---

## 3. Workflows that use text generation

| Workflow | Path | Tokens (code) | Credits | Live app status |
|----------|------|---------------|---------|-----------------|
| **Write → Email** | `write.service.ts` → `generateWriting` | `maxTokens: 1200` | `CREDIT_COST_WRITE_EMAIL` (default **1**) | **Not live-verified** |
| Write → Description / Post | same | 1200 | 1 each (defaults) | **Not live-verified** |
| **Video script** | `processScriptGeneration` | `maxTokens: 2000` | `CREDIT_COST_VIDEO_SCRIPT` (default **2**) | **Not live-verified** |
| Instant page copy | `page.service.ts` | uses text registry | page credit | **Not live-verified** |

**Completed smallest safe real text test:** direct provider call with `maxTokens: 16` (controlled Vitest) — **LIVE-VERIFIED**.

App-level follow-up (still optional): set `AI_DEFAULT_TEXT_PROVIDER=openai`, restart API, run one short Write **EMAIL**.

---

## 4. Credits & scrubbing

| Behavior | Evidence |
|----------|----------|
| Write debit | `writes.test.ts` + ledger (test adapter path) |
| Write refund on provider failure | `credit-hardening.test.ts` (forced `AIProviderError`) |
| Video script refund | `processScriptGeneration` catch → `REFUND` |
| Secret scrubbing | `openai.provider.test.ts` rate-limit mock (key/Bearer not in message) |

---

## 5. Live-test gating

| File | Behavior |
|------|----------|
| `openai.controlled-live.test.ts` | **Official Phase 3.7 entry** — skipped unless `RUN_LIVE_AI_TESTS=1` |
| `openai.provider.test.ts` | Mocked + config-only; no live network |
| `openai.speech.provider.test.ts` | Live speech still gated; not part of this controlled text step |
| `live-providers.gated.test.ts` | Other paid providers gated; OpenAI text deferred to controlled file |

---

## 6. Live test command (executed)

```powershell
$env:RUN_LIVE_AI_TESTS = "1"
pnpm --filter @aas/api exec vitest run src/services/ai/openai.controlled-live.test.ts
# then remove RUN_LIVE_AI_TESTS from the session
```

The test forces `AI_DEFAULT_TEXT_PROVIDER=openai` in-process and keeps speech/image/voice on `test`. Runtime `.env` text provider may still be `test` until explicitly switched for the Write UI.

### Usage notes

| Item | Known / unknown |
|------|-----------------|
| Endpoint | Chat Completions (adapter design) |
| Model intended by test | `gpt-4o-mini` (via `OPENAI_MODEL` default) |
| `maxTokens` | **16** |
| Measured token usage | **Not captured** |
| Measured $ cost | **Not captured** (pre-run estimate was ≪ $0.01; not a measured result) |
| App credits | **0** for this Vitest path (no Write ledger) |

---

## 7. Rollback (post-smoke)

```powershell
Remove-Item Env:RUN_LIVE_AI_TESTS -ErrorAction SilentlyContinue

# Keep apps/api/.env text/speech/image/voice on test unless intentionally enabling Write UI:
#   AI_DEFAULT_TEXT_PROVIDER=test
#   AI_DEFAULT_SPEECH_PROVIDER=test
#   AI_DEFAULT_IMAGE_PROVIDER=test
#   AI_DEFAULT_VOICE_TRAINING_PROVIDER=test
#   VIDEO_RENDERER=ffmpeg
```

Ordinary tests (confirm paid suite stays skipped):

```powershell
pnpm --filter @aas/api test
# openai.controlled-live.test.ts should remain skipped without RUN_LIVE_AI_TESTS=1
```

---

## 8. Files changed (preparation + this update)

| File | Change |
|------|--------|
| `openai.controlled-live.test.ts` | Controlled live OpenAI text entry |
| `registry.selection.test.ts` | Selection without network |
| `openai.provider.test.ts` | No ungated live suite |
| `live-providers.gated.test.ts` | OpenAI text live deferred to controlled file |
| `.env.example` | Document controlled smoke + rollback |
| `PHASE3_7_OPENAI_CONTROLLED_INTEGRATION_REPORT.md` | Preparation + **live evidence addendum** |

**Not changed this update:** Gemini; speech/image/voice defaults; `VIDEO_RENDERER` / `FFMPEG_PATH`; provider selection in `apps/api/.env`.

---

## 9. Regression (non-live, after evidence recorded)

`RUN_LIVE_AI_TESTS` **unset**. No paid calls in this run.

| Suite | Result |
|-------|--------|
| `@aas/shared` | **3 passed** |
| `@aas/api` | **59 passed**, **6 skipped** — includes `openai.controlled-live.test.ts` **skipped** (1 test) without opt-in |
| `@aas/web` | **3 passed** |
| Failures | **None** |

---

## Remaining blockers

1. **App-level OpenAI text** not verified — Write / video script still need `AI_DEFAULT_TEXT_PROVIDER=openai` + restart + one real UI/API generation.  
2. OpenAI **Speech** not live-verified (still gated; speech stays on `test`).  
3. **ElevenLabs** / **fal** credentials still missing; voice/image not live.  
4. **Gemini** not implemented.  
5. Do **not** start Phase 4 until stakeholders accept the remaining gaps (or close them).

---

## Recommendation

Controlled OpenAI **text adapter** smoke is done. Next approved action (optional): switch only `AI_DEFAULT_TEXT_PROVIDER=openai`, restart API, run one short Write EMAIL — then document that as a separate live app-workflow verification. Keep speech/image/voice on `test`. **Do not start Phase 4** yet.
