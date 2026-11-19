# Phase 12.10 — Regression Report

**Date:** 2026-11-11

## Safe tests executed

| Suite | Result |
|---|---|
| OpenVoice CPU smoke (`scripts/smoke_cpu_inference.py`) | **PASS** (`SMOKE_OK`, ~5.1s audio) |
| OpenVoice provider unit tests (mocked HTTP) | **PASS** (3) |
| Registry selection (includes openvoice) | **PASS** |
| Voice / Video API suites | **PASS** (voices, builtin, videos, scene-audio, ffmpeg) |
| Web voice/video units | **PASS** |
| Typecheck api/web/shared | **PASS** |
| Live OpenAI / ElevenLabs suites | **Not run** (by design) |

## Preserved

- OpenAI built-in speech adapter  
- ElevenLabs adapters  
- `test` / `mock_custom` CI path  
- Video READY personal-voice gate  
- FFmpeg renderer  
- Credit prices unchanged  
