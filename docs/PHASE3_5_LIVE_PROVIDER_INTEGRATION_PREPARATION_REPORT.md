# Phase 3.5 — Live AI Provider Integration Preparation

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`

## Verdict

**Adapters are prepared for live OpenAI / ElevenLabs / fal.ai integration. No provider is live-verified in this phase.**

FFmpeg app-level rendering remains configured (`VIDEO_RENDERER=ffmpeg` + verified `FFMPEG_PATH`). Test adapters remain the default for local AI generation. Paid network calls were **not** executed. Phase 4 was **not** started.

---

## Existing implementation audit

### Registry / selection (`apps/api/src/services/ai/registry.ts`)

| Capability | Env enum | Live adapter | Dev/CI |
|------------|----------|--------------|--------|
| Text / script | `AI_DEFAULT_TEXT_PROVIDER` | `openai` | `test` / `stub` |
| Speech | `AI_DEFAULT_SPEECH_PROVIDER` | `elevenlabs` or `openai` | `test` / `stub` |
| Image | `AI_DEFAULT_IMAGE_PROVIDER` | `fal` | `test` / `stub` |
| Voice training | `AI_DEFAULT_VOICE_TRAINING_PROVIDER` | `elevenlabs` | `test` / `stub` |
| Video mux | `VIDEO_RENDERER` | `ffmpeg` (verified) / `creatomate` | `test` |

- `*=test` rejected when `NODE_ENV=production`.
- OpenAI **Images** enum value exists but is **not implemented** (fail-closed message → use fal).

### Adapters reviewed

| Adapter | File | Output | Notes |
|---------|------|--------|-------|
| OpenAI Chat | `openai.provider.ts` | text | Timeouts, 401/429 scrubbing |
| OpenAI Speech | `openai.speech.provider.ts` | `audio/mpeg` MP3 | Built-in voices only; no cloning |
| ElevenLabs TTS | `elevenlabs.provider.ts` | `audio/mpeg` | Requires `voiceId` |
| ElevenLabs IVC | `elevenlabs.provider.ts` | remote `voice_id` | Consent enforced in voice module |
| fal.ai | `fal.image.provider.ts` | image bytes + MIME | `fal.run` + queue fallback |
| FFmpeg | `ffmpeg.renderer.ts` | MP4 | Consumes scene image/audio bytes |

### Domain wiring

- Voice: consent required; samples stored under user; train/preview jobs; credit debit + refund on failure; ownership checks.
- Video scenes: image/audio assets stored with `userId` + `providerKey`; refunds on scene/render failure.
- Credits: existing ledger; costs via `CREDIT_COST_*` env placeholders.
- Jobs: DB-backed worker; UI can re-queue failed batch assets. **Automatic worker retries are intentionally off** (debit/refund runs inside processors — auto-retry would double-refund risk). Documented as a remaining design gap for a future careful change.
- Frontend: **no** `ELEVENLABS` / `FAL_KEY` / `OPENAI_API_KEY` references under `apps/web/src` (grep clean). Only `VITE_API_URL` / `VITE_APP_NAME`.

---

## Provider readiness

| Provider | Code ready | Credentials (this env) | Live verified? |
|----------|------------|------------------------|----------------|
| OpenAI text | Yes | Missing / empty | **No** |
| OpenAI Speech | Yes | Missing / empty | **No** |
| ElevenLabs TTS + IVC | Yes | Missing / empty | **No** |
| fal.ai images | Yes | Missing / empty | **No** |
| FFmpeg mux | Yes | Binary present; app-level verified in Phase 3.4 | **Yes (local)** |

### Missing-credential errors

Verified (gated unit tests): missing keys → `NOT_CONFIGURED` with actionable env var names for OpenAI text/speech, ElevenLabs speech, fal. Stub/`isConfigured()===false` fail closed.

### Asset formats → FFmpeg

| Live provider output | Internal handling | FFmpeg readiness |
|----------------------|-------------------|------------------|
| fal PNG/JPEG/WebP | Stored with MIME; key extension via `extensionForMime` | **Prepared** |
| OpenAI/ElevenLabs MP3 | Stored as `audio/mpeg` + `.mp3` key | **Prepared** (Phase 3.5 fix) |
| Test WAV | `.wav` | Already verified |

**Gap closed this phase:** FFmpeg temp files previously always used `.wav` / `.png` extensions regardless of MIME. Live MP3 speech could demux unreliably. Now extensions follow MIME (`media-extensions.ts` + renderer + scene storage keys). Non-live proof: `ffmpeg.provider-formats.test.ts` encodes a local silent MP3 and renders a valid MP4 with video+audio streams.

### Ownership / credits / security

| Check | Status |
|-------|--------|
| Assets keyed under owning `userId` | Yes |
| Cross-user voice/video denied | Covered by existing tests |
| Credit debit on train/preview/script/image/audio/render | Yes |
| Refund on processor failure | Yes |
| Secrets scrubbed in provider errors | Yes (OpenAI / ElevenLabs / fal) |
| Keys never in browser bundle | Yes |

### Consent / formats / limits (operator notes)

| Topic | Finding | Type |
|-------|---------|------|
| ElevenLabs IVC consent | App requires `consentConfirmed` + stored statement/IP before train | Verified in code |
| ElevenLabs sample | Prefer clean WAV/MP3; app accepts common audio MIME via upload allow-list | Verified / docs |
| ElevenLabs TTS | Needs provider `voice_id` after IVC (or library voice) | Verified |
| OpenAI Speech | Max 4096 chars; built-in voices (`OPENAI_TTS_VOICE`); **no cloning** | Verified |
| OpenAI Speech deprecation | Docs point to Realtime migration by ~Jan 2027 | Provider docs |
| fal FLUX | `FAL_IMAGE_MODEL` default `fal-ai/flux/schnell`; sync + queue | Verified in code |
| Rate limits | 429 mapped to clear provider errors | Verified |

---

## Required credentials (names only)

Server-only (`apps/api/.env` or secret store) — **never** `VITE_*`:

| Variable | Used for |
|----------|----------|
| `OPENAI_API_KEY` | Text scripts + optional Speech TTS |
| `ELEVENLABS_API_KEY` | Voice clone + TTS |
| `ELEVENLABS_TEST_VOICE_ID` | Optional gated live TTS smoke |
| `FAL_KEY` | Scene images |
| `OPENAI_MODEL` / `OPENAI_TTS_MODEL` / `OPENAI_TTS_VOICE` | Optional tuning |
| `ELEVENLABS_TTS_MODEL` / `FAL_IMAGE_MODEL` | Optional tuning |

Preserve:

- `VIDEO_RENDERER=ffmpeg`
- `FFMPEG_PATH=<verified full ffmpeg.exe path>`
- Keep `AI_DEFAULT_*=test` until keys are approved, then switch enums to live providers.

Suggested staging switch (after approval):

```env
AI_DEFAULT_TEXT_PROVIDER=openai
AI_DEFAULT_SPEECH_PROVIDER=elevenlabs   # or openai for TTS-only
AI_DEFAULT_IMAGE_PROVIDER=fal
AI_DEFAULT_VOICE_TRAINING_PROVIDER=elevenlabs
VIDEO_RENDERER=ffmpeg
```

---

## Remaining implementation gaps

1. **No live keys** — cannot claim live generation.  
2. **OpenAI Images** not implemented (use fal).  
3. **Worker auto-retry** not enabled for provider jobs (refund semantics); UI re-queue only.  
4. **Creatomate** still needs public HTTPS `API_URL` if used instead of FFmpeg.  
5. **Legal** retention / commercial IVC / FLUX license still need business confirmation (from Phase 3 evaluation).  
6. End-to-end **live** studio path (live text+image+speech → FFmpeg) not executed.

---

## Live testing procedure (do not run until approved)

1. Place keys in API secret store only; restart API.  
2. Set provider enums as above; keep `VIDEO_RENDERER=ffmpeg`.  
3. Safe config gates (no spend):  
   `pnpm --filter @aas/api exec vitest run src/services/ai/live-providers.gated.test.ts`  
4. Opt-in paid Vitest (spend happens):  
   `RUN_LIVE_AI_TESTS=1` + keys → same file; confirm each LIVE case is not skipped.  
5. Manual Video Studio: consent voice → train → preview → video script → generate scenes → Render MP4 → `ffprobe` download.  
6. Confirm credit debit/refund and ownership.  
7. Write a live-evidence addendum; only then reconsider Phase 4.

Skipped LIVE tests under default CI **must not** be read as live success (currently **5 skipped**).

---

## Estimated API costs / usage *(estimates — re-check vendor pricing)*

| Action | Rough estimate | Basis |
|--------|----------------|-------|
| OpenAI script (`gpt-4o-mini`) | Low cents per script | Token usage varies |
| OpenAI Speech `tts-1` | ~$15 / 1M characters | Provider pricing snapshot |
| ElevenLabs TTS | ~$0.04–$0.08 / 1k chars (plan-dependent) | Provider FAQ snapshot |
| ElevenLabs IVC | Plan quota / commercial tier | Billing docs |
| fal FLUX schnell | ~$0.003 / megapixel | Model page snapshot |
| fal FLUX.1 [dev] | ~$0.025 / megapixel | Model page snapshot |
| FFmpeg render | $0 API (CPU only) | Local |

Recommend starting with **one** OpenAI Speech smoke + **one** fal 512² image + **one** short ElevenLabs TTS before full multi-scene videos.

---

## Changes in this phase

| File | Change |
|------|--------|
| `media-extensions.ts` (+ test) | MIME → extension mapping |
| `ffmpeg.renderer.ts` | Temp files use correct extensions |
| `video.service.ts` | Scene image/audio storage keys follow MIME |
| `elevenlabs.provider.ts` | Actionable NOT_CONFIGURED; empty payload; scrub; TTS timeout |
| `fal.image.provider.ts` | Actionable NOT_CONFIGURED; empty download guard |
| `openai.speech.provider.ts` / `openai.provider.ts` | Clearer NOT_CONFIGURED; trim key check |
| `ffmpeg.provider-formats.test.ts` | **Added** — PNG+MP3 → MP4 without paid APIs |
| `live-providers.gated.test.ts` | OpenAI text gate; MIME map; expanded LIVE suite (still skipped) |
| `videos.test.ts` | Poll job outcomes (avoids race with shared-dev worker) |
| `PHASE3_5_…_REPORT.md` | This report |

Preserved: `VIDEO_RENDERER=ffmpeg`, `FFMPEG_PATH`, Video Studio flow, credit ledger, ownership controls, test adapters.

---

## Regression results (non-live)

| Suite | Result |
|-------|--------|
| `@aas/shared` | **3 passed** |
| `@aas/api` | **56 passed**, **5 skipped** (LIVE opt-in) |
| `@aas/web` | **3 passed** |
| Paid API calls | **0** |

Includes: FFmpeg app-level tests, PNG+MP3 format proof, provider config gates, credit hardening, voices/videos ownership.

---

## Recommendation

1. **Do not start Phase 4.**  
2. Next approved action: supply `OPENAI_API_KEY`, `FAL_KEY`, and `ELEVENLABS_API_KEY` (server-only), switch `AI_DEFAULT_*` enums, then run the live procedure above with spend approval.  
3. Keep FFmpeg as the local mux path; treat live AI content as the remaining blocker to production readiness claims.
