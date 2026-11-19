# AAS Local OpenVoice Engine (Phase 12)

Free, self-hosted personal voice cloning for AI Affiliate Suite.

**Stack:** OpenVoice V2 (tone-color) + MeloTTS (base TTS) · CPU · MIT  
**Does not** fine-tune a per-user neural model — prepares a reference speaker embedding.

## Requirements

- Windows 10/11
- Python 3.10.x (isolated `.venv` here — do **not** use project `.venv310`)
- FFmpeg on PATH
- ~2+ GB free disk for weights + UniDic

## Install

```powershell
# From repo root — create venv if missing
py -3.10 -m venv services\local-voice-engine\.venv
.\services\local-voice-engine\.venv\Scripts\python.exe -m pip install --upgrade pip
.\services\local-voice-engine\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\services\local-voice-engine\.venv\Scripts\python.exe -m pip install -r services\local-voice-engine\requirements.txt
.\services\local-voice-engine\scripts\install_windows_cpu.ps1
.\services\local-voice-engine\.venv\Scripts\python.exe -m unidic download
```

## Start

```powershell
.\services\local-voice-engine\scripts\start_engine.ps1
```

Health: http://127.0.0.1:8095/health

## Wire into API

```
AI_DEFAULT_VOICE_TRAINING_PROVIDER=openvoice
AI_DEFAULT_SPEECH_PROVIDER=openvoice
LOCAL_VOICE_ENGINE_URL=http://127.0.0.1:8095
```

## Smoke test

```powershell
$env:PYTHONPATH="services\local-voice-engine;services\local-voice-engine\vendor\OpenVoice"
.\services\local-voice-engine\.venv\Scripts\python.exe services\local-voice-engine\scripts\smoke_cpu_inference.py
```
