# Phase 11.07 — Security and Privacy Review

**Research date:** 2026-11-11  
**Scope:** Custom voice provider integration for Voice Training + Video Studio

## Threat model (application-relevant)

| Risk | Required control |
|---|---|
| Speaker consent missing/forged | Capture provider-prescribed consent; store consent artifact + timestamp; refuse create without it |
| Cross-user voice isolation | Scope voice profiles and `providerVoiceId` by authenticated user; never list another user’s voice IDs |
| Provider ID leakage | Treat `providerVoiceId` as sensitive handle; return only to owner APIs |
| Credential exposure | Server-side env only (`OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, etc.); never client-exposed |
| Recording upload abuse | Authenticated upload, MIME/size validation, virus scanning if available, SSRF-safe storage URLs |
| Retention overreach | Delete local recordings after provider success where product policy allows; offer user delete |
| Provider-side orphan voices | On profile delete, call provider delete when supported |
| Impersonation / deepfake misuse | Enforce consent; disclose AI-generated speech; block cloning third parties |
| Commercial rights | Confirm plan allows commercial narration for affiliate videos |

## Provider-specific notes

### OpenAI
- Explicit consent phrase + matching sample is a strong privacy control.  
- Recording-based voices limited / eligibility-gated.  
- Review Zero Data Retention limitations for voice features before promising ZDR to customers.  
- Source: https://developers.openai.com/api/docs/guides/custom-voices

### ElevenLabs
- User must own/have rights to the voice.  
- Review retention and commercial terms on current plan.  
- Delete voice API should be wired into profile deletion.  
- Source: https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning

### PlayHT / PlayAI
- Confirm retention, deletion, and commercial license before production.  
- Mark unresolved items NOT VERIFIED until contract review.

### Resemble
- Hosted generative commercial path archived — do not onboard user biometric voice data there for TTS.

## AAS code expectations (reuse)

Existing patterns to preserve:
- Auth-bound voice profile ownership checks
- Storage abstraction for recordings/audio
- Credit gating before expensive synthesis
- No silent fallback to another user’s or built-in voice in Video Studio

## Phase 11 actions taken

- No recordings uploaded  
- No secrets printed  
- No API keys requested in chat  
- No provider defaults changed
