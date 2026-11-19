# Phase 11.03 — ElevenLabs Analysis

**Research date:** 2026-11-11  
**Official sources:**
- https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning
- https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning/instant-voice-cloning
- https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning/professional-voice-cloning
- https://elevenlabs.io/docs/api-reference/text-to-speech
- https://elevenlabs.io/pricing

## Verdict

ElevenLabs is the **best near-term technical fit** for AAS personal custom voices: Instant Voice Cloning creates a reusable voice ID, TTS returns audio suitable for scene storage/FFmpeg, and adapters already exist in-repo (`elevenlabs.provider.ts`).

## Instant vs Professional cloning (do not conflate)

| Type | What it is | What it is not |
|---|---|---|
| **Instant Voice Cloning (IVC)** | Fast clone from short samples; produces voice_id for TTS | Dedicated model training |
| **Professional Voice Cloning (PVC)** | Higher-fidelity dedicated model from larger dataset | Required for every user |

For AAS Voice Training → Video Studio, **IVC is the intended first integration**. PVC may be a premium/operator path later.

## Verified / documented capabilities

| Topic | Status | Notes |
|---|---|---|
| Instant cloning API | SUPPORTED | Add voice from samples |
| Professional training | SUPPORTED | Separate PVC workflow; plan-gated |
| Persistent voice ID | SUPPORTED | Store as `providerVoiceId` |
| Custom voice TTS | SUPPORTED | Text-to-speech with voice_id |
| Stability | SUPPORTED | Native `stability` |
| Similarity / style | SUPPORTED | `similarity_boost`, `style` |
| Speed | SUPPORTED | `speed` parameter documented |
| Pitch | NOT SUPPORTED as native slider | Do not claim a pitch knob |
| Emotion | PARTIALLY SUPPORTED | Style / audio tags (model-dependent) |
| Pronunciation dictionaries | SUPPORTED | Documented feature |
| Languages | SUPPORTED | Multilingual models |
| Voice deletion | SUPPORTED | Delete voice API |
| Commercial usage | SUPPORTED | Paid plan / terms required |

## Consent & samples

ElevenLabs requires users to have rights/consent to the voice. AAS already captures application-level consent.  
Provider-specific recording requirements for IVC differ from OpenAI’s exact consent phrase workflow — adapters must enforce **provider-specific** sample length/format rules, not a single generic script for all providers.

## Fit with current AAS code

Already present:
- Speech provider adapter
- Voice provider add/delete hooks
- Registry credential gating
- Preference for not changing defaults until operator approval

Gaps for live IVC:
- Wire Voice Training READY path to real `addVoice` instead of only `mock_custom`
- Persist ElevenLabs voice_id as `providerVoiceId`
- Map narration prefs to `stability` / `similarity_boost` / `style` / `speed`
- Ensure Video Studio never silently falls back to built-ins (already enforced)

## Pricing model (no invented numbers)

ElevenLabs uses **plan subscriptions + character/credit usage**. Exact tiers and character rates change; use https://elevenlabs.io/pricing at purchase time.  
Separate AAS internal credits from ElevenLabs character billing.

## Risks

1. Operator must approve second AI vendor (OpenAI already preferred).  
2. Voice retention/privacy terms must be reviewed before production.  
3. IVC quality varies with sample quality — PVC may be needed for premium fidelity.  
4. Do not describe IVC as “trained dedicated model.”
