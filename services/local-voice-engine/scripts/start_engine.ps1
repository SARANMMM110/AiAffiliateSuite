$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv\Scripts\python.exe"
Set-Location $Root
$env:OPENVOICE_DEVICE = if ($env:OPENVOICE_DEVICE) { $env:OPENVOICE_DEVICE } else { "cpu" }
$env:LOCAL_VOICE_HOST = if ($env:LOCAL_VOICE_HOST) { $env:LOCAL_VOICE_HOST } else { "127.0.0.1" }
$env:LOCAL_VOICE_PORT = if ($env:LOCAL_VOICE_PORT) { $env:LOCAL_VOICE_PORT } else { "8095" }
Write-Host "Starting local OpenVoice engine on http://$($env:LOCAL_VOICE_HOST):$($env:LOCAL_VOICE_PORT) (device=$($env:OPENVOICE_DEVICE))"
& $VenvPython -m uvicorn app.server:app --host $env:LOCAL_VOICE_HOST --port $env:LOCAL_VOICE_PORT --workers 1
