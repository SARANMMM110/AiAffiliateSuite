# Voice Provider Capability Audit

## Objective

Compare engines that can register a **custom / personal voice** from a user recording and synthesize speech with that exact voice identity. OpenAI built-in TTS is included for contrast only.

## Files inspected

- `apps/api/src/services/ai/openai.speech.provider.ts`
- `apps/api/src/services/ai/elevenlabs.provider.ts`
- `apps/api/src/services/ai/test.media.provider.ts`
- `apps/api/src/services/ai/registry.ts`
- `apps/api/src/config/env.ts`
- `packages/shared/src/openai-speech-voices.ts`

## Comparison

| Capability | OpenAI built-in TTS | ElevenLabs Instant Voice Clone | Mock/Test (`test`) |
|---|---|---|---|
| Custom voice from user recording | **No** | Yes (API `/v1/voices/add`) | Yes (deterministic mock id) |
| Instant clone vs training | N/A | Instant clone | Instant mock registration |
| Typical sample duration | N/A | Short sample(s); vendor docs apply | Any non-empty sample |
| Languages | Model/voice dependent | Multi-language (vendor) | N/A |
| Speed control | Native (`speed`) | Limited / model-dependent | Native mock (duration scaling) |
| Pitch | Not genuine pitch shift | Not treated as native here | Not supported |
| Emotion / style | Model-dependent; not user-clone | Stability / similarity; not full emotion matrix | Hints stored only |
| Stability | No | Native `voice_settings.stability` | Accepted, not audibly modeled |
| Expressiveness | No claim | Partial via settings | Not supported |
| Commercial usage | Per OpenAI ToS | Per ElevenLabs plan/ToS | Test only |
| API availability | Speech API | Voices + TTS API | In-process |
| Cost | Usage-based | Usage / plan | Free (local) |
| Privacy / retention | Vendor policy | Vendor policy; deletion API exists | Local storage only |
| Consent | App-level | App + vendor | App-level |
| Voice deletion | N/A (catalog) | Supported via delete API | Soft-delete local |
| Audio quality | High (synthetic catalog) | High when configured | Synthetic test WAV/MP3 |
| Latency | Low–medium | Medium | Instant |

## Critical finding

**OpenAI built-in voices cannot reproduce a user’s recorded voice.** Selecting `alloy` / `coral` / etc. after recording is **not** personal voice cloning. The product must never silently fall back to a built-in id for a `trained` / custom profile.

## Integration status in this codebase

| Provider | Speech | Voice training | Status |
|---|---|---|---|
| OpenAI | Implemented | Not applicable for cloning | Built-in profiles only |
| ElevenLabs | Implemented (gated on `ELEVENLABS_API_KEY`) | Implemented (gated) | **BLOCKED** until explicit approval + credentials |
| Test / mock_custom | Implemented | Implemented (`mock_custom:{id}`) | **PASS** for automated tests |

## Approval blockers (do not bypass)

1. Provider selection / commercial licensing confirmation.
2. API credentials provisioning (no paid calls from this phase).
3. Explicit approval before uploading user audio to any external vendor.
4. Product pricing decision for analysis / training / preview (existing credit constants preserved; no invented prices).

## Recommendation

Keep the provider abstraction (`VoiceTrainingProvider` + `SpeechGenerationProvider`). Use `AI_DEFAULT_VOICE_TRAINING_PROVIDER=test` for local/CI. Enable ElevenLabs only after written approval; never substitute OpenAI built-in voices for personal clones.
