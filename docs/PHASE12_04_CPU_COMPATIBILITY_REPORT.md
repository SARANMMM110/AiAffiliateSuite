# Phase 12.04 — CPU Compatibility Report

**Date:** 2026-11-11  
**Machine:** Intel i5-13420H, 16 GB RAM, Intel UHD, no NVIDIA/CUDA, Windows, FFmpeg 9.0.2, Python 3.10.11

## Decision

OpenVoice V2 + MeloTTS selected for CPU-only personal voice cloning.

| Check | Result |
|---|---|
| CUDA required? | No — `device=cpu` path |
| GPU-only deps introduced? | No — torch CPU wheel |
| Isolated env? | Yes — `services/local-voice-engine/.venv` |
| `.venv310` modified? | No |
| English-only weight budget | ~350 MiB converter + MeloTTS EN |
| GPT-SoVITS on this laptop | Feasible but slow/heavy — deferred |
| CosyVoice 0.5B on this laptop | Higher RAM/install risk — deferred |

## Expected runtime behavior

- First request: model load + possible HF download  
- Subsequent synthesis: MeloTTS + tone-color convert under a process lock  
- Concurrency: single worker (`uvicorn --workers 1`) to avoid duplicate model copies  

## Smoke test status

**PASS** — `scripts/smoke_cpu_inference.py` printed `SMOKE_OK` on 2026-11-11.

- Device: `cpu` (`torch.cuda.is_available() == False`)
- Reference: self-generated MeloTTS WAV (not a third-party voice)
- Output: ~5.1s / 22050 Hz WAV after tone-color conversion
- Cold first EN MeloTTS pass ~143s (model/NLTK downloads); warm short synth ~10s
