# Phase 11.01 — Provider Comparison Matrix

**Research date:** 2026-11-11  
**Classification key:** SUPPORTED | PARTIALLY SUPPORTED | NOT SUPPORTED | REQUIRES APPROVAL | NOT VERIFIED

| Capability | OpenAI | ElevenLabs | PlayHT / PlayAI | Resemble AI |
|---|---|---|---|---|
| Recording-based voice cloning | REQUIRES APPROVAL | SUPPORTED (IVC/PVC) | SUPPORTED (instant clone docs) | PARTIALLY SUPPORTED (docs exist; commercial TTS archived) |
| Instant cloning | REQUIRES APPROVAL (recording-based, not “instant marketing”) | SUPPORTED (IVC; not dedicated training) | SUPPORTED | NOT VERIFIED for current commercial product |
| Professional training | NOT SUPPORTED (no dedicated PVC equivalent documented) | SUPPORTED (PVC; dedicated model) | NOT VERIFIED | NOT VERIFIED |
| API voice creation | REQUIRES APPROVAL (`POST /audio/voices`) | SUPPORTED (`Add Voice` / IVC) | SUPPORTED (`/cloned-voices/instant`) | PARTIALLY SUPPORTED (API docs exist historically) |
| Persistent voice ID | SUPPORTED (voice_id) | SUPPORTED | SUPPORTED | SUPPORTED (historical) |
| Custom voice TTS | PARTIALLY SUPPORTED (Realtime / GPT-Live paths; Speech API deprecating) | SUPPORTED | SUPPORTED | NOT SUPPORTED for new commercial TTS (archived) |
| Voice preview | PARTIALLY SUPPORTED (generate speech then store) | SUPPORTED | SUPPORTED | NOT VERIFIED |
| Speed control | PARTIALLY SUPPORTED (`speed` on Speech API; Realtime instructions) | SUPPORTED (`speed`) | PARTIALLY SUPPORTED (style/emotion knobs; speed NOT VERIFIED as dedicated param) | NOT VERIFIED |
| Pitch control | NOT SUPPORTED as native slider (instructional for Realtime) | NOT SUPPORTED as native slider (NOT VERIFIED in IVC TTS params) | NOT VERIFIED | NOT VERIFIED |
| Stability control | NOT SUPPORTED as native param | SUPPORTED (`stability`) | NOT VERIFIED as same semantics | NOT VERIFIED |
| Emotion control | PARTIALLY SUPPORTED (instructions / natural language) | PARTIALLY SUPPORTED (style / audio tags on some models) | PARTIALLY SUPPORTED (`emotion` / `styleGuidance`) | NOT VERIFIED |
| Expressiveness | PARTIALLY SUPPORTED (instructions) | PARTIALLY SUPPORTED (`style`) | PARTIALLY SUPPORTED | NOT VERIFIED |
| Pronunciation control | PARTIALLY SUPPORTED (prompt/instructions; SSML limited historically) | SUPPORTED (pronunciation dictionaries) | NOT VERIFIED | NOT VERIFIED |
| Multiple languages | SUPPORTED (model-dependent) | SUPPORTED | SUPPORTED (docs claim multilingual) | NOT VERIFIED |
| Commercial usage | REQUIRES APPROVAL + terms | SUPPORTED on paid plans (terms apply) | SUPPORTED on paid plans (terms apply) | NOT SUPPORTED for hosted generative products (archived) |
| Voice deletion | SUPPORTED (delete voice API documented) | SUPPORTED | SUPPORTED (docs reference delete) | NOT VERIFIED |
| API privacy controls | PARTIALLY SUPPORTED (ZDR limitations for voice features) | PARTIALLY SUPPORTED (plan/privacy docs) | NOT VERIFIED | PARTIALLY SUPPORTED (detection/privacy pivot) |
| Application suitability | Conditional — eligibility + Realtime migration | High — matches current HTTP→file→FFmpeg path | Medium-High — viable alternative | Low — commercial voice platform archived |

## Source links

- OpenAI custom voices: https://developers.openai.com/api/docs/guides/custom-voices  
- OpenAI TTS: https://developers.openai.com/api/docs/guides/text-to-speech  
- ElevenLabs cloning: https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning  
- ElevenLabs IVC: https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning/instant-voice-cloning  
- PlayHT docs: https://docs.play.ht/reference/api-getting-started  
- PlayAI cloning: https://docs.play.ai/documentation/text-to-speech/voice-cloning  
- Resemble archive: https://docs.resemble.ai/voice-archive  

## Notes

- “Instant cloning” for ElevenLabs means **IVC**, not PVC dedicated model training.  
- OpenAI recording-based voices require **sales/org eligibility**; an API key alone is insufficient.  
- Resemble: do not treat marketing pages as proof of active commercial TTS APIs.
