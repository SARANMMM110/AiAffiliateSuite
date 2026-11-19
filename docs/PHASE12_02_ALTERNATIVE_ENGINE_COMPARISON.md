# Phase 12.02 — Alternative Engine Comparison

**Date:** 2026-11-11

| Criterion | OpenVoice V2 + MeloTTS | GPT-SoVITS | CosyVoice |
|---|---|---|---|
| License (code) | MIT | MIT | Apache-2.0 (repo) |
| Weights license | MIT (HF model cards) | Review per release package | **Must verify** FunAudioLLM model card (not assume Apache) |
| CPU inference | Documented | Supported; RTF ~0.5 on M4 CPU (slow) | Possible but heavy (0.3–0.5B) |
| Windows | Feasible | Integrated package / conda | Conda + submodules; Linux wheels common |
| RAM / model size | ~0.35 GB EN path; low | Large multi-model stack | Hundreds of MB–GB |
| Zero-shot clone | Tone-color SE | Yes (5s) / few-shot FT | Zero-shot / instruct |
| Install complexity | Medium | High | High |
| Fit for 16 GB iGPU laptop | **Best** | Risky (slow + heavy) | Risky |
| Emotion controls | Weak on V2 | Partial | Stronger instruct |
| Offline after download | Yes | Yes | Yes |

## Selection

**Selected: OpenVoice V2 + MeloTTS** for free local personal voice on this machine.

GPT-SoVITS and CosyVoice remain documented backups if OpenVoice CPU smoke test fails.
