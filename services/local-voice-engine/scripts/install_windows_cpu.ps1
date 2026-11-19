# Install OpenVoice V2 + MeloTTS into the isolated .venv (CPU only).
# Does NOT touch the project's .venv310.
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv\Scripts\python.exe"
$Vendor = Join-Path $Root "vendor"
$OpenVoice = Join-Path $Vendor "OpenVoice"

if (-not (Test-Path $VenvPython)) {
  throw "Missing venv at $VenvPython — create it first with Python 3.10."
}

New-Item -ItemType Directory -Force -Path $Vendor | Out-Null

if (-not (Test-Path $OpenVoice)) {
  Write-Host "Cloning OpenVoice..."
  git clone --depth 1 https://github.com/myshell-ai/OpenVoice.git $OpenVoice
} else {
  Write-Host "OpenVoice already present at $OpenVoice"
}

Write-Host "Installing MeloTTS (git)..."
& $VenvPython -m pip install "git+https://github.com/myshell-ai/MeloTTS.git"

Write-Host "Installing OpenVoice runtime deps (path-based; skip broken av source build)..."
& $VenvPython -m pip install wavmark==0.0.3 "faster-whisper>=1.0.3" whisper-timestamped==1.14.2 "numpy>=1.24,<2"

Write-Host "Downloading UniDic (required by MeloTTS Japanese import path)..."
& $VenvPython -m unidic download

Write-Host "Downloading OpenVoice V2 checkpoints from Hugging Face..."
$env:PYTHONPATH = "$Root;$OpenVoice"
& $VenvPython -c "from app.engine import ensure_checkpoints; from app import config; config.ensure_dirs(); ensure_checkpoints(); print('checkpoints ok', config.CHECKPOINTS_DIR)"

Write-Host "Install complete. Start with: .\scripts\start_engine.ps1"
Write-Host "Smoke: set PYTHONPATH then run scripts\smoke_cpu_inference.py"
