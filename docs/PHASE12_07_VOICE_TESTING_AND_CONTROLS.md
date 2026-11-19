# Phase 12.07 — Voice Testing and Controls

**Date:** 2026-11-11

## Testing Studio

Existing Voice Training page “Test Your Voice” path remains. With `openvoice` speech provider it synthesizes using the saved personal `providerVoiceId`.

## Control matrix (OpenVoice V2)

| Control | Classification | Wired? |
|---|---|---|
| Speaking speed | Native MeloTTS `speed` | Yes |
| Accent (EN-US/BR/…) | Native MeloTTS base speaker | Yes (env default + engine) |
| Tone color / identity | Native OpenVoice SE | Yes (from recording) |
| Pitch | Optional FFmpeg post-process | Yes when `pitch ≠ 0` |
| Emotion | Unsupported on V2 | Not exposed as fake slider effect |
| Expressiveness / stability | Unsupported as native params | Saved prefs only; not claimed as applied |
| Pronunciation dictionaries | Unsupported | No |

Do not claim unsupported sliders change audio.
