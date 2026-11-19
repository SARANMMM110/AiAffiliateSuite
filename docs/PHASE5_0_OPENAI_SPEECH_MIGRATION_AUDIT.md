# Phase 5.0 — OpenAI Speech Migration Audit

Date: 2026-11-10  
Project: `D:\MMM\AI Affiliate`  
Scope: **Audit only** — no code changes, no env flips, no paid API calls.

Related: OpenAI-only migration review; Phase 4.x Speech LIVE-VERIFIED (adapter + scene audio); Images LIVE-VERIFIED + default enabled; voice cloning deferred.

---

## 1. Executive answer

| Question | Answer |
|----------|--------|
| Can OpenAI built-in voices support preview + scene narration consistently? | **Yes**, after the Speech adapter honors `request.voiceId` and Voice Studio exposes a built-in picker that stores the same id on a READY profile |
| Can preview work without training / cloning? | **Yes** — create READY `VoiceProfile` rows with `providerKey=openai` and `providerVoiceId=<builtin>` (no sample, no training job) |
| Is current adapter sufficient for cutover? | **No** — it **ignores** `request.voiceId` and always uses `OPENAI_TTS_VOICE` |
| Voice cloning in this release? | **Deferred** — not supported as product parity |
| Recommendation | Proceed to plan → **READY FOR IMPLEMENTATION** (built-in voices only) |

---

## 2. Current product state (verified)

| Capability | Provider / default | Verification |
|------------|--------------------|--------------|
| Text | OpenAI | LIVE-VERIFIED |
| Images | OpenAI (default enabled) | LIVE-VERIFIED (adapter + app scene image) |
| Speech adapter | OpenAI selectable | LIVE-VERIFIED (provider + scene audio) |
| `AI_DEFAULT_SPEECH_PROVIDER` | **`test`** (local `.env`) | Unchanged |
| Voice training | `test` | Cloning deferred |
| Video render | FFmpeg | LIVE / app-verified earlier |
| ElevenLabs adapters | Still in tree | Not removed |

Schema Zod defaults remain `stub` for AI slots; runtime `.env` overrides as above. This audit does **not** change `.env`.

---

## 3. Existing workflow architecture

### 3.1 End-to-end Voice Studio → Speech

```text
Voice Studio UI (voice-studio-page.tsx)
  → createVoice (consent + DRAFT profile, providerKey = voiceTraining registry key)
  → record/upload sample
  → POST /api/voices/:id/train
       → debit CREDIT_COST_VOICE_TRAINING
       → VOICE_TRAINING job → registry.voiceTraining.trainVoice
       → VoiceProfile READY + providerVoiceId (clone id)
  → POST /api/videos/:id/preview (via /api/voices/:id/preview)
       → requires status=READY AND providerVoiceId
       → debit CREDIT_COST_VOICE_PREVIEW
       → VOICE_PREVIEW job → registry.speech.generateSpeech({ text, voiceId: providerVoiceId })
       → store MP3/WAV → previewAssetId
```

**Gap for OpenAI cutover:** Preview and training assume a **trained** `providerVoiceId`. Built-in OpenAI voices never go through `voiceTraining`. Enabling `speech=openai` today makes every preview/narration sound like `OPENAI_TTS_VOICE` regardless of profile.

### 3.2 Video scene narration

```text
Video create (optional voiceProfileId) → VideoProject.voiceProfileId
  → POST …/generate-audio
  → processSceneAudio
       → load voice.providerVoiceId if voiceProfileId set
       → registry.speech.generateSpeech({ text: narration, voiceId })
       → measureAudioDurationSec
       → storage …-audio.{ext}
       → scene.audioAssetId + durationSec
```

Video Library UI lists **READY** voice profiles only (`video-studio-page.tsx` / library create form). Built-in profiles that are READY will appear here without further video UI work if create API returns them as READY.

### 3.3 OpenAI Speech adapter today

File: `apps/api/src/services/ai/openai.speech.provider.ts`

| Behavior | Current |
|----------|---------|
| Endpoint | `POST /v1/audio/speech` |
| Auth | `OPENAI_API_KEY` |
| Model | `OPENAI_TTS_MODEL` default `tts-1` |
| Voice | **`OPENAI_TTS_VOICE` only** — `request.voiceId` ignored |
| Format | `mp3` → `audio/mpeg` |
| Limits | 4096 chars; 60s timeout; scrubbed errors |
| Cloning | Explicitly not supported |

### 3.4 Interfaces (preserve)

`SpeechGenerationRequest`: `{ text, voiceId? }`  
`SpeechGenerationResult`: `{ mimeType, bytes, usage }`  
Credits, duration measurement, storage, ownership checks are provider-agnostic and must remain.

### 3.5 Consent / ownership / delete

- Create requires `consentConfirmed` + cloning-oriented consent statement (shared schema).
- Ownership via `requireOwnedVoice` (userId / ADMIN).
- Delete soft-sets `DELETED`; remote delete only if `providerKey === "elevenlabs"`.
- Historical rows must **not** be hard-deleted by migration.

---

## 4. Official OpenAI built-in voices (documentation)

Sources (2026-11-10):

- [Create speech API](https://developers.openai.com/api/reference/resources/audio/subresources/speech/methods/create)
- [Text to speech guide](https://developers.openai.com/api/docs/guides/text-to-speech)

### 4.1 Full built-in list (Speech API `voice` string)

Documented built-in identifiers (13):

`alloy`, `ash`, `ballad`, `coral`, `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`, `verse`, `marin`, `cedar`

Guide recommends **`marin`** or **`cedar`** for best quality. Voices optimized for English; multi-language input supported similarly to Whisper language set.

### 4.2 Model × voice matrix (must not invent)

| Model | Supported built-in voices | `instructions` |
|-------|---------------------------|----------------|
| `tts-1`, `tts-1-hd` | **9:** `alloy`, `ash`, `coral`, `echo`, `fable`, `onyx`, `nova`, `sage`, `shimmer` | **Not supported** |
| `gpt-4o-mini-tts` (+ dated snapshots in API ref) | **13:** full list above | **Supported** (optional) |

**Current code default:** `OPENAI_TTS_MODEL=tts-1` → UI must not offer `ballad`, `verse`, `marin`, `cedar` unless the configured model is upgraded.

### 4.3 Custom / prompt voices (out of scope)

| Mode | Speech `/v1/audio/speech` | This release |
|------|---------------------------|--------------|
| Built-in string voice | Yes | **In scope** |
| Custom voice `{ id }` from consented recordings | Eligibility-gated | **Deferred** |
| Prompt-to-voice | GPT-Live only | **Unsupported** here |

### 4.4 Deprecation

`tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` (and listed snapshots) scheduled shutdown **2027-01-06**; migration path is Realtime (`gpt-realtime-2.1-mini`), **not** a drop-in Speech model swap. Near-term Speech API remains usable; budget Realtime as a later phase.

### 4.5 Policy note

OpenAI usage policies require clear disclosure that TTS audio is **AI-generated**, not a human voice. Built-in picker UX must not imply cloning.

---

## 5. Gap analysis vs Phase 5 goals

| Goal | Today | Needed |
|------|-------|--------|
| Built-in voice selection | Env-only `OPENAI_TTS_VOICE` | Catalog + UI + API create/select |
| Preview uses selected voice | Requires train; adapter ignores id | READY built-in profile + adapter honors id |
| Narration uses same voice | Passes `providerVoiceId`; ignored by OpenAI | Adapter honors id |
| MP3 + FFmpeg | Already proven with OpenAI speech | Keep |
| No cloning presentation | UI is cloning/training-first | Redesign Voice Studio primary path |
| Preserve history | Soft-delete only | Keep; label legacy/trained as deferred |

---

## 6. Files inspected (audit inventory)

| Area | Paths |
|------|-------|
| Speech | `openai.speech.provider.ts`, `openai.speech.*.test.ts`, `openai.scene-audio.controlled-live.test.ts` |
| Registry / types | `registry.ts`, `types.ts`, `test.media.provider.ts` |
| Voices | `voice.service.ts`, `voices.routes.ts`, `voices.test.ts`, `voice-preview-storage.test.ts` |
| Videos | `video.service.ts` (`processSceneAudio`), video create `voiceProfileId` |
| Web | `voice-studio-page.tsx`, video library voice `<select>`, `services/voices.ts` |
| Shared | `packages/shared/src/schemas/voices.ts` |
| Schema | `VoiceProfile.providerKey` / `providerVoiceId` / consent fields |
| Env | `env.ts`, `.env.example`, local defaults (speech=`test`) |

---

## 7. Risks (audit-level)

1. **Enabling speech=openai without voiceId support** → all content uses one env voice; product appears broken.  
2. **Offering 13 voices on `tts-1`** → API 400s for unsupported ids.  
3. **Leaving cloning UI as primary** → users attempt training under `voiceTraining=test` / ElevenLabs messaging.  
4. **Legacy ElevenLabs `providerVoiceId`s** with OpenAI speech → invalid voice unless validated/fallback.  
5. **2027 Speech shutdown** → separate Realtime migration required later.

---

## 8. Audit conclusion

Architecture can support OpenAI built-in voices with **small, interface-preserving** changes: validate/map `voiceId` in the Speech adapter; add a built-in voice profile creation path; retarget Voice Studio to a picker; keep training/cloning deferred and historical records intact.

**Do not** flip `AI_DEFAULT_SPEECH_PROVIDER` until those changes ship and are regression-tested.

Companion plan: `docs/PHASE5_0_OPENAI_SPEECH_MIGRATION_PLAN.md`.
