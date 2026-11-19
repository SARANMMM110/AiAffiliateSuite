# OpenAI-Only Provider Migration Plan

Date: 2026-11-10  
Companion audit: `docs/OPENAI_ONLY_PROVIDER_AUDIT.md`  
Status: **PLAN ONLY** — do not implement until reviewed and approved.  
No paid API calls. Do not remove fal/ElevenLabs adapters until cutover is approved.

---

## 1. Target architecture

| Product need | Provider |
|--------------|----------|
| Text (Write, Instant Page, Video Script) | OpenAI Chat Completions |
| Scene / marketing images | OpenAI Images API |
| Narration / TTS | OpenAI Speech (built-in voices near-term) |
| Video render | Local FFmpeg |
| Voice “training” / cloning | **Decision required** (see §5) — not a silent swap |

**Single external AI credential:** `OPENAI_API_KEY` (server-side only).

Keep: `test` / `stub` adapters for CI. Keep credit debit/refund, ownership, FFmpeg.

---

## 2. Dependency matrix

| Feature / dependency | Today | OpenAI replacement | Action |
|----------------------|-------|--------------------|--------|
| Write Email/Description/Post | OpenAI text **LIVE-VERIFIED** | Same | **Keep** |
| Instant Page AI | OpenAI text **LIVE-VERIFIED** | Same | **Keep** |
| Video script | OpenAI text **LIVE-VERIFIED** | Same | **Keep** |
| Scene audio | OpenAI speech **LIVE-VERIFIED** | Same | Enable when approved |
| Voice preview | Speech registry | OpenAI built-in voice | Map UI to built-in ids |
| fal.ai scene images | Adapter ready, default off, **NOT** live | OpenAI Images adapter (**to build**) | **Implement + live-verify** then retire fal path |
| ElevenLabs TTS | Adapter ready, default off | OpenAI Speech | Stop selecting elevenlabs |
| ElevenLabs Instant Voice Clone | Only real `voiceTraining` backend | Recording custom voices (**gated**) or redesign | **Cannot claim parity** without eligibility |
| Prompt-to-voice (OpenAI) | N/A | GPT-Live only | **Unsupported** for current Speech pipeline |
| Creatomate | Optional renderer | Unrelated to AI provider | Out of scope; FFmpeg remains |
| Anthropic key in env schema | Unused optional | N/A | Ignore / later cleanup |

Legend for implementation status after migration:

- **Replace** — swap provider behind existing interface  
- **Implement** — missing OpenAI adapter  
- **Redesign** — product/API shape must change  
- **Unsupported / restricted** — do not ship as equivalent without access + redesign  

---

## 3. Files that would need modification (when approved)

### Must change (core cutover)

| File | Why |
|------|-----|
| `apps/api/src/services/ai/openai.image.provider.ts` | **New** — Images generations (+ optional edits) |
| `apps/api/src/services/ai/registry.ts` | Wire real OpenAI image; optionally drop fal/elevenlabs selection later |
| `apps/api/src/config/env.ts` | `OPENAI_IMAGE_MODEL`, sizes; eventually deprecate `FAL_*` / `ELEVENLABS_*` |
| `apps/api/.env` / `.env.example` | Document OpenAI-only keys; do not enable live image/speech until approved |
| `apps/api/src/services/ai/provider-messages.ts` | Point operators to OpenAI, not fal |
| `apps/api/src/modules/videos/video.service.ts` | Error strings; optional size mapping for images |
| `apps/api/src/modules/voices/voice.service.ts` | Remove ElevenLabs-only delete; OpenAI voice-training adapter or feature flag |

### Tests to add / update

| File | Why |
|------|-----|
| `openai.image.provider.test.ts` | **New** mocked unit tests |
| `openai.image.controlled-live.test.ts` | **New** gated one-call live smoke |
| `openai.scene-image.controlled-live.test.ts` | **New** optional app-level image job smoke |
| `registry.selection.test.ts` | Assert openai image selectable |
| `live-providers.gated.test.ts` | Retire fal/ElevenLabs live instructions |
| `fal.image.controlled-live.test.ts` | Deprecate / skip permanently after cutover |
| Voice / video tests | Ensure test providers still pass; add OpenAI mapping cases |

### Docs

| File | Why |
|------|-----|
| New Phase reports | Image LIVE-VERIFIED evidence |
| Phase 4.5 fal plan | Supersede with OpenAI image plan |
| This plan + audit | Source of truth until implementation |

### Do **not** delete until post-cutover approval

- `fal.image.provider.ts` (+ tests)  
- `elevenlabs.provider.ts`  
- Existing fal/ElevenLabs gated tests  

---

## 4. Configuration changes (proposed — not applied)

### Keep now (no change until approval)

```env
AI_DEFAULT_TEXT_PROVIDER=openai
AI_DEFAULT_SPEECH_PROVIDER=test
AI_DEFAULT_IMAGE_PROVIDER=test
AI_DEFAULT_VOICE_TRAINING_PROVIDER=test
VIDEO_RENDERER=ffmpeg
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4o-mini
```

### After OpenAI image LIVE-VERIFIED + approval

```env
AI_DEFAULT_IMAGE_PROVIDER=openai
OPENAI_IMAGE_MODEL=gpt-image-2.5-flare   # confirm current docs at ship time
# Prefer b64_json in adapter; no FAL_KEY required
```

### After speech enablement approval

```env
AI_DEFAULT_SPEECH_PROVIDER=openai
OPENAI_TTS_MODEL=tts-1          # or successor while Speech API lives
OPENAI_TTS_VOICE=alloy
```

### Voice training (only if eligibility + redesign approved)

```env
AI_DEFAULT_VOICE_TRAINING_PROVIDER=openai   # requires new enum value + adapter
# May need Realtime session path — not current Speech adapter
```

### Remove after deprecation window (optional cleanup)

- `FAL_KEY`, `FAL_IMAGE_MODEL`
- `ELEVENLABS_API_KEY`, `ELEVENLABS_TTS_MODEL`
- Enum values `fal` / `elevenlabs` from env schema

**Credit costs:** leave unchanged unless separately approved.

---

## 5. Voice Studio decision tree (required before coding training)

```text
Goal: personal cloned narration?
├─ No → Ship built-in OpenAI voices only (low complexity)
└─ Yes → Is org approved for OpenAI recording-based custom voices?
          ├─ No → Defer cloning / redesign UX (unsupported today)
          └─ Yes → Implement consent+sample → /audio/voice_consents + /audio/voices
                    then generate via documented path (likely Realtime, not tts-1)
                    Prompt-to-voice ≠ Speech API — do not use for Video Studio TTS
```

---

## 6. Test and regression strategy

### Non-live (every PR)

1. `pnpm test` (shared + api + web) with `RUN_LIVE_AI_TESTS` unset  
2. Assert all controlled-live suites **skip**  
3. Registry selection: openai text/speech/image selectable; fal/elevenlabs not required  
4. Scene image/audio credit hardening still passes with test providers  
5. FFmpeg suite still passes  

### Gated live (explicit approval, one call each)

| Order | Suite | Max paid calls |
|------:|-------|----------------|
| 1 | Existing OpenAI speech controlled-live (if re-check needed) | 1 Speech |
| 2 | **New** OpenAI image controlled-live | 1 Images |
| 3 | Optional app-level scene-image live | 1 Images + 1 credit |
| 4 | Optional full pipeline (script + 3 speech + 3 image + FFmpeg) | Budgeted separately |

### Cutover checklist

- [ ] OpenAI image unit + controlled live **LIVE-VERIFIED**  
- [ ] App scene image with OpenAI **LIVE-VERIFIED**  
- [ ] Speech remains **LIVE-VERIFIED** under openai default  
- [ ] Voice product decision documented  
- [ ] Defaults flipped only after approval  
- [ ] fal/ElevenLabs code paths disabled or removed in a follow-up PR  
- [ ] Full `pnpm test` green; no accidental live opt-in  

---

## 7. Recommended implementation order

1. **Approve this plan** (especially Voice Studio scope).  
2. **Implement OpenAI Images adapter** behind existing `ImageGenerationProvider` (b64 preferred).  
3. **Unit + gated live image smoke** (one request).  
4. **App-level scene-image live** (credits/storage/association).  
5. **Enable `AI_DEFAULT_IMAGE_PROVIDER=openai`** (approved cutover).  
6. **Enable `AI_DEFAULT_SPEECH_PROVIDER=openai`** if not already (approved).  
7. **Voice Studio:** built-in picker **or** gated custom-voice project (separate milestone).  
8. **Deprecate fal/ElevenLabs** adapters and docs; update Phase 4.5 recommendations.  
9. **Plan Speech→Realtime** before 2027-01-06 TTS shutdown (separate phase).  

---

## 8. Final statements

| Question | Answer |
|----------|--------|
| Can one OpenAI API key support the intended product? | **Yes for text, images, built-in-voice speech, and FFmpeg video.** |
| Which features use OpenAI directly today? | Text workflows; Speech adapter (not default-enabled). |
| Which need implementation? | OpenAI Images adapter + registry wiring. |
| Which have limitations? | Voice cloning; Speech API deprecation (2027); image size enum mapping. |
| What must be redesigned? | ElevenLabs-equivalent Instant Voice Clone → OpenAI custom voice/Realtime **or** simplify to built-in voices. |
| Estimated complexity | **Medium** without cloning parity; **High** with cloning parity. |
| Migrate now without approval? | **No** — plan only. |

---

## 9. Strict non-goals (this document)

- No implementation  
- No paid API calls  
- No default flips  
- No adapter deletion  
- No fal live execution  
- No Gemini / new third-party AI vendors  
