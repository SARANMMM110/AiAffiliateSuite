# Phase 9.12.04 — Custom Voice Implementation

## Objective

Register a personal custom voice id via provider abstraction; never swap to OpenAI built-ins.

## Architecture

`VoiceTrainingProvider.trainVoice` → `providerVoiceId` on `VoiceProfile` → speech uses that exact id.

## Providers

| Key | Behavior |
|---|---|
| `test` | Returns `mock_custom:{label}` — marked mock |
| `elevenlabs` | Live clone API when key present |
| OpenAI | Not a training provider |

## Status

- Mock path: **PASS** in tests
- Live ElevenLabs: **BLOCKED** (approval + credentials)
- OpenAI clone: **NOT SUPPORTED**

## Security

Consent required; ownership enforced; no cross-user access; soft-delete; optional remote ElevenLabs delete.
