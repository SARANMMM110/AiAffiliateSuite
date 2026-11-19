# Phase 12.01 — OpenVoice V2 Technical Audit

**Date:** 2026-11-11  
**Sources:**
- https://github.com/myshell-ai/OpenVoice
- https://docs.myshell.ai/technology/openvoice
- https://github.com/myshell-ai/MeloTTS
- https://huggingface.co/myshell-ai/OpenVoiceV2

## Architecture (not a standalone TTS)

OpenVoice V2 is a **tone-color converter** layered on a **base TTS**:

1. **MeloTTS** — generates speech in a base speaker voice from text (speed control).  
2. **OpenVoice SE extractor** — builds a speaker embedding from the user’s reference recording.  
3. **ToneColorConverter** — converts MeloTTS output timbre toward the reference embedding.

This is **reference-based cloning / tone-color transfer**, not fine-tuning a new neural model per user.

## CPU support

Official demo sets `device = "cuda:0" if torch.cuda.is_available() else "cpu"`.  
**CPU inference is supported.** MeloTTS documents CPU real-time capability.

## Model sizes (approximate, verified from public reports + HF layout)

| Asset | ~Size |
|---|---|
| Converter `checkpoint.pth` | ~125 MiB |
| MeloTTS English checkpoint | ~208 MiB |
| Source speaker embeddings (`ses/*.pth`) | negligible |
| **English-only working set** | **~350 MiB weights** |

Do not download all language MeloTTS variants unless needed.

## Native languages (V2)

English, Spanish, French, Chinese, Japanese, Korean.  
Other languages: **not claimed equivalent without testing**.

## Controls

| Control | Status |
|---|---|
| Speaking speed | Native MeloTTS `speed` |
| Accent (EN variants) | Native MeloTTS base speakers (US/BR/IN/AU/Default) |
| Tone color / identity | Native converter from reference SE |
| Emotion tags | **Not in V2** (V1 had styles; V2 dropped them) |
| Pitch slider | Not native — optional FFmpeg post-process only if explicitly labeled |
| Rhythm / pauses / intonation | Mostly inherited from MeloTTS base; not independent knobs |

## Windows

Community Windows install guides exist. Official path uses MeloTTS + checkpoints from Hugging Face (`myshell-ai/OpenVoiceV2`) because older S3 host URLs are unreliable.

## Suitability for i5-13420H / 16 GB / no CUDA

**PASS as first candidate** — small weights, explicit CPU path, MIT code+weights.
