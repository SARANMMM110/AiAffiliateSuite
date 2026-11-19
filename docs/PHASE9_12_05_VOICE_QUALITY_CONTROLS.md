# Phase 9.12.05 — Voice Quality Controls

## Classification

| Control | Classification |
|---|---|
| Speaking speed | **NATIVE PROVIDER CONTROL** (OpenAI `speed`; mock scales duration) |
| Stability | **NATIVE PROVIDER CONTROL** on ElevenLabs; accepted by mock |
| Clarity (similarity boost) | **NATIVE PROVIDER CONTROL** on ElevenLabs |
| Pitch | **NOT SUPPORTED** (UI disabled) |
| Expressiveness | **NOT SUPPORTED** (UI disabled) |
| Emotion intensity | **NOT SUPPORTED** (UI disabled) |
| Pause length | **NOT SUPPORTED** (UI disabled) |
| Emphasis | **NOT SUPPORTED** (UI disabled) |
| Style / tone presets | Hint metadata only — **does not change voice identity** |

## Persistence

`preferredSettings` + named configurations in `VoiceProfile.metadata`.

## Credits

Changing sliders/presets does not charge credits. Preview/generation follows existing credit rules.
