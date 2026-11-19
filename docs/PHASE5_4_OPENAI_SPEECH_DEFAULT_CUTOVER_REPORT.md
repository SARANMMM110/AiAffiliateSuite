# Phase 5.4 — OpenAI Speech Provider Default Cutover

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Prior: Phase 5.1–5.2 (**PASS**) · Phase 5.3 live preview (**PASSED**, operator: 1 test, one Speech call, preview debit verified)

**Scope:** Flip local default Speech provider to OpenAI.  
**Not in scope:** Paid API calls, controlled-live execution, cloning, adapter/contract/credit changes, text/image/voice-training default changes.

---

## 1. Status summary

| Item | Status |
|------|--------|
| Pre-cutover audit recorded | **PASS** |
| `apps/api/.env` Speech default → `openai` | **PASS** |
| `.env.example` docs updated; template value remains `stub` | **PASS** |
| Registry selects OpenAI Speech when default=`openai` | **PASS** (unit) |
| OpenAI Speech `isConfigured` with key present / fail-closed without key | **PASS** (unit; no network) |
| Built-in `providerVoiceId` preview + scene passthrough | **PASS** (mocked) |
| Legacy ElevenLabs id guard under OpenAI Speech | **PASS** (mocked) |
| Full `pnpm test` | **PASS** |
| Paid / controlled-live calls this phase | **PASS** (none) |
| Other provider defaults + credit costs unchanged | **PASS** |
| Running API process picked up new env | **NOT VERIFIED** (restart required — see §9) |
| Production deployment cutover | **BLOCKED** / out of scope |

---

## 2. Pre-cutover configuration audit

### `apps/api/.env` (before)

| Variable | Pre-cutover value |
|----------|-------------------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` |
| `AI_DEFAULT_SPEECH_PROVIDER` | `test` |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` |
| `VIDEO_RENDERER` | `ffmpeg` |
| `OPENAI_TTS_MODEL` | *(unset — schema default `tts-1`)* |
| `OPENAI_TTS_VOICE` | *(unset — schema default `alloy`)* |
| `CREDIT_COST_VOICE_PREVIEW` | `1` |
| `CREDIT_COST_VOICE_TRAINING` | `10` |
| `CREDIT_COST_SCENE_AUDIO` | `1` |
| `OPENAI_API_KEY` | present (value not recorded) |

### `.env.example` (before)

| Variable | Value | Notes |
|----------|-------|-------|
| `AI_DEFAULT_*` / `VIDEO_RENDERER` | `stub` | Intentional fail-closed template / schema-aligned safe defaults |
| `OPENAI_TTS_MODEL` / `OPENAI_TTS_VOICE` | `tts-1` / `alloy` | Documented |

### Registry resolution (code)

- `AI_DEFAULT_SPEECH_PROVIDER=openai` → `createOpenAISpeechProvider()` (`registry.ts`).
- `isConfigured()` → boolean presence of `OPENAI_API_KEY` (no silent fallback to `test`).
- Missing key → `NOT_CONFIGURED` on `generateSpeech`.
- Unknown/non-openai selection falls through to stub; `test` only when explicitly selected (and not in production).
- Vitest `src/test/setup.ts` still forces providers to `test` for ordinary suites (does not rewrite `.env`).

### Compatibility guards (unchanged)

- `assertSpeechVoiceCompatibleWithProvider` rejects non-allowlisted ids when speech key is `openai`.
- Preview and scene narration call that guard before the Speech network path.
- Built-in READY profiles store `providerVoiceId` and pass it into `generateSpeech({ voiceId })`.

---

## 3. Exact configuration changes

### Modified

| File | Change |
|------|--------|
| `apps/api/.env` | `AI_DEFAULT_SPEECH_PROVIDER=test` → `AI_DEFAULT_SPEECH_PROVIDER=openai` |
| `.env.example` | Comment block documents approved local Speech cutover + rollback; **assigned template values remain `stub`** |

### Not modified

- `AI_DEFAULT_TEXT_PROVIDER`, `AI_DEFAULT_IMAGE_PROVIDER`, `AI_DEFAULT_VOICE_TRAINING_PROVIDER`, `VIDEO_RENDERER`
- `OPENAI_TTS_MODEL` / `OPENAI_TTS_VOICE` (still schema defaults when unset)
- Credit costs, adapters, API contracts, voice catalog, Prisma, FFmpeg
- Controlled-live gates / `RUN_LIVE_AI_TESTS`

### Post-cutover `apps/api/.env` (required set)

| Variable | Required | Actual | Status |
|----------|----------|--------|--------|
| `AI_DEFAULT_TEXT_PROVIDER` | `openai` | `openai` | **PASS** |
| `AI_DEFAULT_IMAGE_PROVIDER` | `openai` | `openai` | **PASS** |
| `AI_DEFAULT_SPEECH_PROVIDER` | `openai` | `openai` | **PASS** |
| `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `test` | `test` | **PASS** |
| `VIDEO_RENDERER` | `ffmpeg` | `ffmpeg` | **PASS** |

TTS model/voice preserved via unset → schema defaults `tts-1` / `alloy`.  
`OPENAI_API_KEY` remains present (not printed).

---

## 4. Registry and runtime verification

| Check | Evidence | Status |
|-------|----------|--------|
| Registry selects OpenAI Speech when default=`openai` | `registry.selection.test.ts` | **PASS** |
| `isConfigured()===true` with key | same + `openai.speech.provider` / gated tests | **PASS** |
| Missing key → `isConfigured()===false`, `NOT_CONFIGURED` | `live-providers.gated.test.ts` | **PASS** |
| No silent switch to test provider | `resolveSpeechProvider` only returns `test` when explicitly set | **PASS** |
| No automatic retries introduced | No code changes to adapters/jobs | **PASS** |
| Live process env reload | Requires API restart | **NOT VERIFIED** |

---

## 5. Built-in voice and legacy compatibility verification

| Check | Evidence | Status |
|-------|----------|--------|
| Built-in create → READY, `providerVoiceId` set | `voices.builtin.test.ts` | **PASS** |
| Preview passes selected `providerVoiceId` to speech | `voices.builtin.test.ts` (mocked speech) | **PASS** |
| Scene narration passes built-in voice id | `scene-audio-builtin-voice.test.ts` | **PASS** |
| Legacy ElevenLabs id fails with actionable validation under openai speech | same suite | **PASS** |
| Preview MP3 storage MIME/extension | `voice-preview-storage.test.ts` | **PASS** |
| Additional paid preview / scene narration this phase | Not run | **PASS** (none) |

---

## 6. Test commands and results

Focused (no live gate):

```powershell
pnpm --filter @aas/api exec vitest run src/services/ai/registry.selection.test.ts src/services/ai/openai.speech.provider.test.ts src/services/ai/live-providers.gated.test.ts src/modules/voices/voices.builtin.test.ts src/modules/voices/voice-preview-storage.test.ts src/modules/voices/voices.test.ts src/modules/videos/scene-audio-builtin-voice.test.ts src/modules/credits/credit-hardening.test.ts src/modules/credits/credit.test.ts
```

**Result:** 9 files, **85 passed**, 2 skipped (gated live stubs inside live-providers) — **PASS**

Full:

```powershell
pnpm test
```

| Package | Result |
|---------|--------|
| `@aas/shared` | **PASS** — 3 |
| `@aas/api` | **PASS** — 149 passed, 13 skipped (controlled-live) |
| `@aas/web` | **PASS** — 15 |

`RUN_LIVE_AI_TESTS` was **not** set. No controlled-live suite executed.

---

## 7. Confirmation: zero paid API calls

| Check | Status |
|-------|--------|
| No `RUN_LIVE_AI_TESTS=1` | **PASS** |
| Controlled-live suites skipped | **PASS** |
| No new preview / scene-audio / render generation in this milestone | **PASS** |
| Operator Phase 5.3 live result accepted as prior evidence | **PASS** (external) |

---

## 8. Confirmation: other defaults and credit costs unchanged

| Item | Value | Status |
|------|-------|--------|
| Text provider | `openai` | **PASS** (unchanged) |
| Image provider | `openai` | **PASS** (unchanged) |
| Voice training | `test` | **PASS** (unchanged) |
| Video renderer | `ffmpeg` | **PASS** (unchanged) |
| `CREDIT_COST_VOICE_PREVIEW` | `1` | **PASS** |
| `CREDIT_COST_VOICE_TRAINING` | `10` | **PASS** |
| `CREDIT_COST_SCENE_AUDIO` | `1` | **PASS** |
| ElevenLabs / fal adapters | retained | **PASS** |

---

## 9. API restart instructions

The running API process may still hold the previous in-memory env (`AI_DEFAULT_SPEECH_PROVIDER=test`).

1. Stop the API process (Ctrl+C in the API terminal, or stop the job that hosts `apps/api`).
2. Start it again from the repo so it reloads `apps/api/.env`, for example:
   ```powershell
   pnpm --filter @aas/api dev
   ```
   (or the project’s usual API start command).
3. Confirm Speech is live-configured only after restart (e.g. Voice Studio preview or scene audio against a built-in READY profile). Do **not** treat a pre-restart process as cut over.

Vitest continues to force `test` providers via `src/test/setup.ts`; that is intentional for non-live CI and does not undo the local `.env` cutover.

---

## 10. Rollback instructions

If Speech must be disabled without a code revert:

1. Edit `apps/api/.env`:
   ```text
   AI_DEFAULT_SPEECH_PROVIDER=openai
   ```
   →
   ```text
   AI_DEFAULT_SPEECH_PROVIDER=test
   ```
2. Restart the API process (same as §9).
3. Do **not** auto-rollback on a single failing test without diagnosing cause (key missing, wrong voice id, credits, job worker, etc.). Prefer fix-forward when the failure is configuration or data related.

Spend stop for paid TTS: Speech on `test` (or remove/unset `OPENAI_API_KEY` only if intentionally disabling all OpenAI modalities — not recommended as a speech-only rollback).

---

## 11. Remaining limitations / unverified

| Item | Classification |
|------|----------------|
| API process restarted and serving OpenAI Speech | **NOT VERIFIED** |
| Post-cutover interactive Voice Studio / Video Studio smoke | **NOT VERIFIED** |
| Additional controlled-live after cutover | **NOT VERIFIED** (not required for 5.4) |
| Voice cloning | **BLOCKED** / deferred |
| Production / staging env cutover | **BLOCKED** / out of scope |
| Removing ElevenLabs or fal | Out of scope — adapters retained |

---

## 12. Final recommendation

**Phase 5.4 complete** for local configuration: Speech default is `openai` in `apps/api/.env`, regressions green, no paid calls in this milestone. **Restart the API** before treating the running app as cut over.
