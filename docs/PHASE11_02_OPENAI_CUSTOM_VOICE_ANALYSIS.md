# Phase 11.02 — OpenAI Custom Voice Analysis

**Research date:** 2026-11-11  
**Official sources:**
- https://developers.openai.com/api/docs/guides/custom-voices
- https://developers.openai.com/api/docs/guides/text-to-speech
- https://developers.openai.com/api/reference/resources/audio/subresources/voices/methods/create
- https://developers.openai.com/api/reference/resources/audio/subresources/voice_consents/methods/create
- https://developers.openai.com/api/docs/guides/realtime

## Verdict

OpenAI **does** document recording-based custom voices. They are **not** available to every API customer. Access is **REQUIRES APPROVAL / eligible organizations**. Suitable as a long-term OpenAI-centric option **only after** eligibility confirmation and a Realtime-oriented speech migration plan.

## Verified capabilities

| Topic | Status | Evidence |
|---|---|---|
| Recording-based custom voices | REQUIRES APPROVAL | Custom Voices guide: limited to eligible customers |
| Separate consent recording | SUPPORTED (required) | Consent must match prescribed phrase; separate from sample |
| Sample recording | SUPPORTED | ≤ 60 seconds; formats MPEG/WAV/OGG/AAC/FLAC/WebM/MP4 |
| Voice create API | SUPPORTED (if eligible) | `POST /audio/voices` with consent + audio |
| Persistent voice ID | SUPPORTED | Returned voice id reusable |
| Org voice limit | SUPPORTED constraint | Max **20** recording-based voices per organization (documented) |
| Built-in voices remain | SUPPORTED | Alloy/Ash/etc. still available for Speech API until shutdown |
| Prompt-to-voice | PARTIALLY SUPPORTED | GPT-Live path; **not** personal cloning from user recordings |
| ZDR / retention | PARTIALLY SUPPORTED / limited | Voice features have documented retention/ZDR caveats |

## Consent requirements (critical)

OpenAI requires a **matching speaker consent recording** with **exact prescribed wording**.  
Do **not** submit the Voice Training expressive paragraph as consent audio.

Application impact:
1. Capture consent audio separately.  
2. Capture sample audio separately (≤ 60s).  
3. Validate formats and duration before upload.  
4. Only mark profile READY after successful provider voice create.

## Speech generation compatibility (important nuance)

Documented facts to reconcile carefully:

1. Custom Voices guide describes creating voices and using them with speech products.  
2. TTS guide documents shutdown of `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` on **January 6, 2027**.  
3. Migration target: **`gpt-realtime-2.1-mini` via Realtime API**.  
4. Realtime models are **not** drop-in replacements for `POST /v1/audio/speech`.

**Implication for AAS:** Video Studio currently expects a synchronous/buffer speech provider (`generateSpeech` → file → FFmpeg). OpenAI custom voice production for offline scene audio likely requires either:
- Realtime session capture → persist audio buffer, or
- a still-documented Speech API path while eligible models remain (verify at implementation time against live docs).

Do **not** assume every custom voice works with every speech model.

## Controls

| Control | Native param? | Instruction/prompt? | Post-process? |
|---|---|---|---|
| Speed | Speech API: yes (`speed`); Realtime: primarily instructions | Yes | Optional |
| Pitch | No native slider | Instructional only | Possible |
| Stability | No | No | N/A |
| Emotion / tone / style | No dedicated enums for custom voices | Yes (instructions) | No |
| Pronunciation | Limited | Yes | Possible |
| Similarity | Implicit via cloning quality | No | No |

## Pricing

Do **not invent prices**. OpenAI pricing is usage/model-based and plan-dependent.  
Confirm current rates on the official pricing page before commercial commitment.  
Custom voice access may require sales engagement beyond self-serve API billing.

## Suitability for AI Affiliate Suite

| Criterion | Assessment |
|---|---|
| Matches current HTTP speech adapter | Weak without Realtime redesign |
| Personal identity preservation | Strong if eligible |
| Consent/legal workflow | Strong (explicit phrase + matching speaker) |
| Org scale (many users each with a voice) | Weak (20 recording voices / org) |
| OpenAI-only stack preference | Strong politically; medium technically |
| Near-term Video Studio go-live | Conditional / delayed |

**Recommendation:** Treat OpenAI as **primary long-term candidate only after eligibility confirmation**. For immediate personal-voice Video Studio readiness, prefer a provider already compatible with buffer TTS (ElevenLabs), while keeping OpenAI built-in TTS intact.
