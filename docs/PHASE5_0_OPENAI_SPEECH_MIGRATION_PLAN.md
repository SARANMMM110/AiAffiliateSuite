# Phase 5.0 — OpenAI Speech Migration Plan (Built-in Voices)

Date: 2026-11-10  
Companion audit: `docs/PHASE5_0_OPENAI_SPEECH_MIGRATION_AUDIT.md`  
Status: **PLAN ONLY** — do not implement until approved.  
No paid API calls. No `.env` changes in this phase. Voice cloning deferred.

---

## 1. Target for first Speech release

| Capability | In scope |
|------------|----------|
| Select OpenAI **built-in** voices | Yes |
| Voice preview with selected built-in voice | Yes |
| Video scene narration with **same** voice id | Yes |
| MP3 storage + measured duration + FFmpeg | Yes (preserve) |
| Credit debit/refund for preview + scene audio | Yes (preserve) |
| Server-side `OPENAI_API_KEY` only | Yes |
| Voice cloning / ElevenLabs IVC / OpenAI custom voices | **No — deferred** |
| Prompt-to-voice / GPT-Live | **No** |
| Flip `AI_DEFAULT_SPEECH_PROVIDER` | **Separate cutover** after implementation + tests |

**Single external AI credential remains `OPENAI_API_KEY`.**

---

## 2. Supported voice identifiers (official)

Documented Speech API built-ins (13):

`alloy`, `ash`, `ballad`, `coral`, `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`, `verse`, `marin`, `cedar`

### Model policy (required)

| Configured `OPENAI_TTS_MODEL` | Voices exposed in product |
|-------------------------------|---------------------------|
| `tts-1` / `tts-1-hd` (current default) | **Only 9:** `alloy`, `ash`, `coral`, `echo`, `fable`, `onyx`, `nova`, `sage`, `shimmer` |
| `gpt-4o-mini-tts` | **All 13** |

**Recommended for implementation (config change in code defaults / `.env.example` only after approval — not local `.env` in Phase 5.0 prep):**

- Prefer documenting a cutover option to `OPENAI_TTS_MODEL=gpt-4o-mini-tts` so `marin`/`cedar` (docs’ quality recommendation) are available.
- First UI must call a shared helper `voicesForModel(model)` — never hard-list 13 against `tts-1`.
- Optional `instructions`: support **only** when model ≠ `tts-1`/`tts-1-hd`; **omit from v1 UI** unless explicitly added later.

**Default voice when `voiceId` omitted:** `OPENAI_TTS_VOICE` (today `alloy`) if that value is valid for the model; else first allowlisted voice.

**Invalid `voiceId`:** `VALIDATION_ERROR` (do not silently ignore unknown ids once honor-path ships). Empty/undefined → env default.

---

## 3. Design — Voice Studio (built-in picker)

### Product intent

Primary path: **choose a built-in OpenAI voice** (AI-generated, not a clone).  
Secondary: list historical profiles; training/cloning marked **deferred / unavailable**.

### UX (minimal change — same route `/app/voice`)

1. **Banner / copy:** “Built-in AI voices for narration. Personal voice cloning is not available in this release.” (AI-generated disclosure.)  
2. **Built-in picker:** radio/select of allowlisted ids for current model; short display names = id (or light labels without inventing personality claims beyond docs).  
3. **Select / save:** creates (or reuses) a user-owned `VoiceProfile`:
   - `providerKey = "openai"`
   - `providerVoiceId = <builtin>`
   - `status = READY`
   - `sampleAssetId = null`, no training job
   - Consent: acknowledgment that audio is AI-generated (distinct from cloning consent text)
4. **Preview:** existing preview control on READY profile — no training gate for built-in.  
5. **Saved list:** show `providerKey` + badge `Built-in` vs `Legacy / trained (cloning deferred)`.  
6. **Hide or disable** record/upload/train for built-in profiles; keep delete (soft).  
7. **Do not** present built-ins as “your cloned voice”.  
8. **Do not** delete historical rows.

### Video Studio

No new nav. Existing READY voice dropdown already works once built-in profiles are READY. Optionally filter or label `openai` built-ins first.

### Preview without training

**Yes** — via READY built-in `VoiceProfile` + existing `POST /api/voices/:id/preview` (passes `providerVoiceId` into Speech). No separate paid catalog call required beyond preview itself.

---

## 4. Backend migration design (smallest safe set)

### 4.1 OpenAI Speech adapter

File: `openai.speech.provider.ts`

1. Resolve voice:  
   `request.voiceId` if allowlisted for `OPENAI_TTS_MODEL` → else if missing, `OPENAI_TTS_VOICE` if allowlisted → else error.  
2. Reject non-allowlisted non-empty `voiceId` with `VALIDATION_ERROR`.  
3. Keep `response_format: "mp3"`, scrubbing, timeouts, `isConfigured()`.  
4. Export `OPENAI_SPEECH_VOICES_BY_MODEL` / `resolveOpenAISpeechVoice(model, voiceId?)` for unit tests + API.

**Do not** change `SpeechGenerationProvider` interface shape.

### 4.2 Shared catalog

- `packages/shared`: constants + zod enum/helpers for built-in ids; `CreateBuiltInVoiceProfileSchema` (name optional, `builtInVoiceId`, AI disclosure ack).  
- Expose list endpoint or include in existing voices list with `kind`/`source` in summary (via `metadata` or new optional response field — prefer `metadata: { source: "openai_builtin" }` to avoid Prisma migration if possible).

### 4.3 Voice service / routes

| Change | Purpose |
|--------|---------|
| `createBuiltInVoice` (new) | Create READY openai profile without training |
| Preview gate | Allow READY + `providerVoiceId` (already); ensure built-in never requires train |
| Train path | Return clear “cloning deferred” when speech strategy is openai-only / training off |
| `mapVoice` | Surface `source` / built-in flag for UI |
| Delete | Keep soft-delete; no remote OpenAI delete for built-ins |
| List | Include built-in READY profiles for Video Studio |

**Preserve:** ownership checks, preview/scene credit debit+refund, MP3 extension mapping, duration measurement in `processSceneAudio`.

### 4.4 Video narration

No change required to `processSceneAudio` if `providerVoiceId` is the OpenAI built-in string — once adapter honors `voiceId`.

Guard: if linked profile has non-allowlisted id (legacy ElevenLabs), fail with actionable message (“Select a built-in OpenAI voice”) rather than calling API with garbage.

### 4.5 Test provider

`testSpeechProvider` may continue ignoring `voiceId` (deterministic WAV). Do not break CI.

### 4.6 ElevenLabs

Keep adapters. Do not remove. Do not require `ELEVENLABS_API_KEY` for this release.

---

## 5. Exact files requiring modification (when approved)

### Must change

| File | Why |
|------|-----|
| `apps/api/src/services/ai/openai.speech.provider.ts` | Honor + validate `voiceId` |
| `apps/api/src/services/ai/openai.speech.provider.test.ts` | Voice resolve / invalid / default cases |
| `apps/api/src/modules/voices/voice.service.ts` | Built-in create; mapping; train messaging |
| `apps/api/src/modules/voices/voices.routes.ts` | New built-in create route |
| `packages/shared/src/schemas/voices.ts` (+ exports) | Built-in schema + catalog helpers |
| `apps/web/src/pages/voice-studio-page.tsx` | Built-in picker; defer cloning UX |
| `apps/web/src/services/voices.ts` | API client for built-in create |
| `.env.example` | Document model/voice allowlist notes; optional `gpt-4o-mini-tts` recommendation |

### Likely / optional

| File | Why |
|------|-----|
| `apps/api/src/modules/videos/video.service.ts` | Validate voice id before Speech call (legacy profiles) |
| `apps/web/src/pages/video-studio-page.tsx` (library) | Label built-in voices in select |
| `apps/api/src/services/ai/registry.selection.test.ts` | Unchanged unless speech selection assertions expand |
| New: `voices.builtin.test.ts` / extend `voices.test.ts` | Built-in create + preview with mock speech |
| New: gated live preview with chosen voice (optional later) | Separate approval |

### Do not change in first implementation PR

- Local `apps/api/.env` provider defaults  
- Credit cost values  
- FFmpeg config  
- Removing ElevenLabs / fal  
- Prisma destructive migrations (prefer `metadata` for source flag)  
- Voice cloning adapters

---

## 6. Configuration (proposed — not applied now)

### Keep unchanged now

```env
AI_DEFAULT_TEXT_PROVIDER=openai
AI_DEFAULT_IMAGE_PROVIDER=openai
AI_DEFAULT_SPEECH_PROVIDER=test
AI_DEFAULT_VOICE_TRAINING_PROVIDER=test
VIDEO_RENDERER=ffmpeg
```

### After implementation + non-live tests (still needs explicit cutover approval)

```env
AI_DEFAULT_SPEECH_PROVIDER=openai
# Recommended if shipping all 13 voices / marin|cedar:
# OPENAI_TTS_MODEL=gpt-4o-mini-tts
OPENAI_TTS_VOICE=alloy
```

Do **not** modify local `.env` during planning or until cutover approval.

---

## 7. Test strategy

### Non-live (every implementation PR)

1. Adapter unit tests: each allowlisted voice for `tts-1` (9) and for `gpt-4o-mini-tts` (13) via mocked fetch asserting `body.voice`.  
2. Default voice when `voiceId` omitted.  
3. Invalid voice id → `VALIDATION_ERROR`.  
4. Model mismatch (e.g. `marin` + `tts-1`) → validation error.  
5. Voices API: create built-in → READY, ownership, list, preview job with mock speech using that `providerVoiceId`.  
6. Scene audio path with mocked OpenAI speech + `voiceProfileId` pointing at built-in profile (assert fetch voice).  
7. Existing `voices.test.ts` consent/ownership/train-with-test-provider still pass.  
8. `voice-preview-storage.test.ts`, duration, credit-hardening, FFmpeg provider-formats.  
9. Registry selection; full `pnpm test`.  
10. Confirm controlled-live suites still **skip** without `RUN_LIVE_AI_TESTS`.

### Gated live (separate approvals later — do not run in Phase 5.0)

| Order | Suite | Max paid calls |
|------:|-------|----------------|
| 1 | Existing speech adapter live (optional re-check) | 1 |
| 2 | New: preview with non-default built-in (e.g. `coral`) | 1 |
| 3 | Existing scene-audio live with built-in profile | 1 |

### Suggested commands (implementation phase)

```powershell
pnpm --filter @aas/api exec vitest run src/services/ai/openai.speech.provider.test.ts
pnpm --filter @aas/api exec vitest run src/modules/voices
pnpm --filter @aas/api exec vitest run src/modules/credits/credit-hardening.test.ts
pnpm --filter @aas/api exec vitest run src/services/rendering/ffmpeg.provider-formats.test.ts
pnpm --filter @aas/api exec vitest run src/services/ai/registry.selection.test.ts
pnpm test
```

---

## 8. Risks and rollback

| Risk | Mitigation | Rollback |
|------|------------|----------|
| Wrong voice set for model | `voicesForModel` single source of truth | Revert adapter PR |
| Silent ignore of voiceId (status quo) | Unit tests assert request body | N/A (fix) |
| Users still try cloning | UI deferral + train API message | Keep training disabled |
| Legacy profile ids break narration | Validate before OpenAI call | User reselects built-in |
| Speech default flip spend | Cutover only after approval | `AI_DEFAULT_SPEECH_PROVIDER=test` |
| 2027 deprecation | Track Realtime phase | N/A short-term |

**Env rollback:** set `AI_DEFAULT_SPEECH_PROVIDER=test` (no code revert required for spend stop).

---

## 9. Voice cloning limitations (explicit)

- Not in this release.  
- OpenAI recording custom voices: eligibility-gated; may need Realtime — separate project.  
- Prompt-to-voice: GPT-Live only — unsupported for Video Studio TTS.  
- ElevenLabs IVC remains in codebase but is not the OpenAI-only product path.  
- Do not market built-in selection as “voice cloning.”

---

## 10. Recommended implementation sequence

1. **Approve this plan** (built-in only; cloning deferred; model policy).  
2. Shared catalog + `resolveOpenAISpeechVoice`.  
3. Update OpenAI Speech adapter + unit tests.  
4. Backend `createBuiltInVoice` + route + voices tests (mock speech).  
5. Voice Studio UI picker + deferred cloning copy; wire client.  
6. Optional video select labeling + legacy id guard in `processSceneAudio`.  
7. Full `pnpm test` green; live suites still skipped.  
8. **Separate approval:** gated live preview with non-default voice.  
9. **Separate approval:** `AI_DEFAULT_SPEECH_PROVIDER=openai` cutover + regression.  
10. Later: Realtime TTS migration before 2027-01-06; cloning decision.

---

## 11. Final statements

| Question | Answer |
|----------|--------|
| Can one OpenAI key cover built-in speech preview + narration? | **Yes** |
| Must adapter change before global speech enablement? | **Yes** |
| Can preview work without training? | **Yes** (READY built-in profiles) |
| Must Voice Studio change? | **Yes** (picker + defer cloning UX) |
| Complexity | **Low–Medium** |
| Flip speech default in this prep phase? | **No** |
| Implement cloning? | **No** |

---

## 12. Final recommendation

**READY FOR IMPLEMENTATION**

Scope locked to: honor/validate built-in `voiceId`, model-aware allowlist, built-in VoiceProfile create + Voice Studio picker, preserve MP3/duration/credits/ownership/FFmpeg, keep speech default at `test` until a later cutover approval. Voice cloning remains deferred.
