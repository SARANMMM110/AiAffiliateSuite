# Phase 12.03 — License and Model Weight Review

**Date:** 2026-11-11

## OpenVoice

| Artifact | License | Source |
|---|---|---|
| OpenVoice code | MIT | https://github.com/myshell-ai/OpenVoice/blob/main/LICENSE |
| OpenVoice V2 weights | MIT (model card) | https://huggingface.co/myshell-ai/OpenVoiceV2 |
| MeloTTS code | MIT | https://github.com/myshell-ai/MeloTTS |
| MeloTTS English weights | MIT (model card) | https://huggingface.co/myshell-ai |

**Verified statement:** Project documents free commercial use for V1/V2 under MIT from April 2024.

## Dependencies (not identical to MIT by assumption)

| Dependency | Notes |
|---|---|
| PyTorch | BSD-style |
| librosa / numpy / scipy | BSD / permissive |
| faster-whisper | MIT; may pull CTranslate2 |
| wavmark | Separate package; used for optional watermarking |
| unidic (Japanese) | Dictionary download; only if JP used |

**Do not assume** every transitive wheel is MIT. Runtime deps are standard OSS scientific stack.

## GPT-SoVITS / CosyVoice

- GPT-SoVITS: MIT code; confirm each checkpoint package at download time.  
- CosyVoice: Apache-2.0 repo text ≠ automatic commercial clearance for every FunAudioLLM weight — verify model card before production use.

## Application policy

Local inference only. No upload of user recordings to third-party cloud speech APIs.
