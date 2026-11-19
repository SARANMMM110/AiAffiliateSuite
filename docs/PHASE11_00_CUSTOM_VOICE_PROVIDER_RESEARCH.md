# Phase 11.00 — Custom Voice Provider Research

**Research date:** 2026-11-11  
**Phase type:** Evaluation and architecture preparation only  
**Live/paid actions:** None (no subscriptions, accounts, uploads, or paid API calls)

## Objective

Identify viable providers for genuine personal custom voice synthesis across Voice Training and Video Studio, and prepare an architecture plan that preserves existing OpenAI built-in TTS and mock/test paths.

## Files inspected (local)

- `apps/api/src/services/ai/types.ts`
- `apps/api/src/services/ai/registry.ts`
- `apps/api/src/services/ai/openai.speech.provider.ts`
- `apps/api/src/services/ai/elevenlabs.provider.ts`
- `apps/api/src/services/ai/test.media.provider.ts`
- `apps/api/src/modules/voices/voice.service.ts`
- `apps/api/src/modules/videos/video.service.ts`
- `packages/shared/src/schemas/voices.ts`
- `docs/PHASE9_12_FINAL_CLOSEOUT.md`
- `docs/VIDEO_STUDIO_FINAL_CLOSEOUT.md`
- `docs/VOICE_PROVIDER_CAPABILITY_AUDIT.md`

## Current product state (verified in code)

| Area | State |
|---|---|
| Voice Training Studio | Recording, analysis, mock custom voice, quality prefs |
| Video Studio | Requires READY personal custom voice; rejects OpenAI built-ins |
| OpenAI speech adapter | Built-in `/v1/audio/speech` only |
| ElevenLabs adapters | Speech + voice add/delete present, credential-gated |
| Mock/test providers | Deterministic `mock_custom:{id}` for CI |
| Live custom voice | BLOCKED pending provider approval |

## Official sources consulted

1. https://developers.openai.com/api/docs/guides/custom-voices  
2. https://developers.openai.com/api/docs/guides/text-to-speech  
3. https://developers.openai.com/api/reference/resources/audio/subresources/voices/methods/create  
4. https://developers.openai.com/api/reference/resources/audio/subresources/voice_consents/methods/create  
5. https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning  
6. https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning/instant-voice-cloning  
7. https://elevenlabs.io/pricing  
8. https://docs.play.ht/reference/api-getting-started  
9. https://docs.play.ai/documentation/text-to-speech/voice-cloning  
10. https://playht.co/pricing  
11. https://docs.resemble.ai/voice-archive  
12. https://docs.resemble.ai/voice-creation/voices/clone-overview  

## High-level findings

1. **OpenAI now documents recording-based custom voices**, but they are **limited to eligible/approved organizations** and require a separate consent phrase recording plus a matching sample.  
2. OpenAI’s **Speech API models `tts-1`, `tts-1-hd`, and `gpt-4o-mini-tts` are documented to shut down on January 6, 2027**. Migration target is **`gpt-realtime-2.1-mini` via Realtime API**, which is **not** a drop-in `/v1/audio/speech` replacement.  
3. **ElevenLabs Instant Voice Cloning** remains the closest fit to the current AAS HTTP buffer → storage → FFmpeg pipeline and already has adapters in-repo.  
4. **PlayHT/PlayAI** documents instant clone + TTS stream APIs and is a credible alternative.  
5. **Resemble AI** documentation states hosted generative voice products are **no longer offered as commercial paid products** (archive / detection-focused pivot). Treat as unsuitable for new commercial TTS/cloning dependency.

## Recommendation preview (operator approval required)

| Role | Provider |
|---|---|
| Best near-term fit for current Video Studio architecture | **ElevenLabs Instant Voice Cloning** |
| Best OpenAI-centric long-term option (if eligibility granted) | **OpenAI recording-based custom voices + Realtime migration** |
| Best alternative | **PlayHT / PlayAI** |
| Not recommended for new commercial voice cloning | **Resemble AI (hosted voice platform archived)** |

Final selection requires operator approval. No credentials or defaults were changed in this phase.
