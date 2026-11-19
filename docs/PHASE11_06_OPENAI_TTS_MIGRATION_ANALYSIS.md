# Phase 11.06 — OpenAI TTS Migration Analysis

**Research date:** 2026-11-11  
**Official source:** https://developers.openai.com/api/docs/guides/text-to-speech  
**Related:** https://developers.openai.com/api/docs/guides/realtime  
**Related:** https://developers.openai.com/api/docs/guides/custom-voices

## Documented shutdown

OpenAI documents that the following Speech API models shut down on **January 6, 2027**:

- `tts-1`
- `tts-1-hd`
- `gpt-4o-mini-tts`

Documented migration target: **`gpt-realtime-2.1-mini`** through the **Realtime API**.

## Impact on AI Affiliate Suite

| Area | Impact |
|---|---|
| Existing scene narration (`openai.speech.provider`) | Uses Speech API models → must migrate before 2027-01-06 |
| Built-in voice previews | Same Speech API path |
| Custom voice creation | Separate Voices/Consent APIs; eligibility-gated |
| Custom voice selection | Voice IDs may be Realtime-oriented; verify model compatibility at implement time |
| Audio response handling | Realtime is session/stream oriented, not a simple HTTP audio blob |
| FFmpeg scene audio storage | Still requires a final PCM/MP3/WAV file; Realtime output must be captured & persisted |
| Speech generation jobs | Background workers need session lifecycle, reconnect, and artifact finalization |
| Voice quality instructions | Realtime favors natural-language instructions over Speech `speed` alone |
| Backend adapter design | Current `SpeechProvider.generateSpeech(): Buffer` remains valid as a façade, but OpenAI adapter internals must change |

## Compatibility findings (verified vs assumption)

| Statement | Classification |
|---|---|
| Speech models above shut down 2027-01-06 | **Verified** (TTS guide) |
| Migration target is Realtime `gpt-realtime-2.1-mini` | **Verified** (TTS guide) |
| Realtime is a drop-in for `/v1/audio/speech` | **False / not supported** |
| Recording custom voices require eligibility | **Verified** (Custom Voices guide) |
| All custom voices work with all speech models | **Assumption — do not rely** |
| Current AAS can keep Speech adapter unchanged until migration project | **Acceptable for Phase 11** (explicit: no adapter rewrite this phase) |

## Migration recommendation (no code changes in Phase 11)

### Near term (now → mid-2026)

1. Keep existing OpenAI built-in Speech adapter working.  
2. Prefer **ElevenLabs (or PlayHT)** for personal custom voice Video Studio go-live.  
3. Track OpenAI eligibility for recording-based voices in parallel.

### Mid term (before 2027-01-06)

1. Design `OpenAIRealtimeSpeechAdapter` behind the existing `SpeechProvider` interface.  
2. Capture Realtime audio into a buffer/file before storage/FFmpeg.  
3. Re-test built-in voice previews and any OpenAI custom voice IDs.  
4. Update job timeouts and retry semantics for session-based synthesis.  
5. Revisit instruction-based quality controls vs deprecated Speech params.

### Decision gate

Do **not** build new long-lived product features exclusively on `tts-1` / `tts-1-hd` / `gpt-4o-mini-tts`.  
Any new OpenAI custom-voice work must include a Realtime migration plan in the same epic.

## Explicit Phase 11 constraint

No changes were made to the working OpenAI speech adapter. No live API calls were performed.
