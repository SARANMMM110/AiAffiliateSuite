# Phase 11.04 — Alternative Provider Analysis (PlayHT / PlayAI & Resemble AI)

**Research date:** 2026-11-11

## Provider C — PlayHT / PlayAI

**Official sources:**
- https://docs.play.ht/reference/api-getting-started
- https://docs.play.ai/documentation/text-to-speech/voice-cloning
- https://playht.co/docs
- https://playht.co/pricing

### Verdict

PlayHT/PlayAI is a **credible alternative** for instant custom voice cloning + TTS. Documentation describes instant clone endpoints and TTS streaming suitable for offline capture. It is a strong backup if ElevenLabs is declined and OpenAI eligibility is unavailable.

### Documented capabilities (evidence-based)

| Topic | Status | Notes |
|---|---|---|
| Instant voice cloning | SUPPORTED | Instant clone API documented |
| Professional dedicated training | NOT VERIFIED | Do not assume PVC-equivalent without docs |
| Persistent voice ID | SUPPORTED | Cloned voice identifiers returned |
| TTS generation | SUPPORTED | Stream/file generation documented |
| Emotion / style guidance | PARTIALLY SUPPORTED | `emotion`, `styleGuidance` appear in docs |
| Speed / pitch / stability | NOT VERIFIED for all as native knobs | Map only after reading current request schema |
| Commercial usage | SUPPORTED | Paid plans; confirm terms |
| Privacy / deletion | PARTIALLY SUPPORTED / NOT VERIFIED | Confirm delete + retention in current docs before go-live |
| Pricing | Plan + usage | Use official pricing page; do not invent rates |

### Integration notes for AAS

- Would require a **new** speech/voice adapter (not present today).  
- Fits HTTP/stream → buffer → storage → FFmpeg pattern better than OpenAI Realtime.  
- Provider-specific consent/sample rules must be isolated in the adapter.

### Risks

- Branding/docs split between PlayHT and PlayAI can cause stale references.  
- Some quality controls are NOT VERIFIED as first-class parameters.  
- Commercial terms and data retention must be confirmed before production.

---

## Provider D — Resemble AI

**Official sources:**
- https://www.resemble.ai/
- https://docs.resemble.ai/voice-archive
- https://docs.resemble.ai/voice-creation/voices/clone-overview

### Verdict

**Not recommended** as a new commercial custom-voice TTS dependency for AAS.

Resemble’s documentation indicates hosted generative voice products have been **archived / repositioned** toward detection and related offerings. Historical clone/TTS docs may still exist, but marketing or legacy pages must **not** be treated as proof of a currently sold commercial TTS platform.

| Topic | Status |
|---|---|
| Custom voice cloning (historical docs) | PARTIALLY SUPPORTED / archived context |
| Commercial hosted TTS for new apps | NOT SUPPORTED (archived / not offered as commercial paid product per archive docs) |
| Emotional control / voice editing | NOT VERIFIED for current commercial TTS |
| Privacy / detection focus | Documented pivot exists |
| Application suitability | **Low** |

### Risks if ignored

Selecting Resemble based on outdated clone marketing would create a dead-end integration and commercial risk.

---

## Additional providers

No further providers were expanded into the matrix. Candidate watch-list (not evaluated in depth this phase): Cartesia, Azure Custom Neural Voice, Google Chirp/custom voice — only if OpenAI/ElevenLabs/PlayHT are all blocked.
