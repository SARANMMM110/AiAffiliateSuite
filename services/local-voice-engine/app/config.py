from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = Path(os.environ.get("OPENVOICE_DATA_DIR", ROOT / "data"))
VOICES_DIR = DATA_DIR / "voices"
TMP_DIR = DATA_DIR / "tmp"
CHECKPOINTS_DIR = Path(
    os.environ.get("OPENVOICE_CHECKPOINTS_DIR", ROOT / "checkpoints_v2")
)
OPENVOICE_SRC = Path(
    os.environ.get("OPENVOICE_SRC", ROOT / "vendor" / "OpenVoice")
)

HOST = os.environ.get("LOCAL_VOICE_HOST", "127.0.0.1")
PORT = int(os.environ.get("LOCAL_VOICE_PORT", "8095"))
DEVICE = os.environ.get("OPENVOICE_DEVICE", "cpu")
DEFAULT_LANGUAGE = os.environ.get("OPENVOICE_DEFAULT_LANGUAGE", "EN")
DEFAULT_SPEAKER = os.environ.get("OPENVOICE_DEFAULT_SPEAKER", "EN-US")
SYNTHESIS_TIMEOUT_SEC = int(os.environ.get("OPENVOICE_SYNTHESIS_TIMEOUT_SEC", "300"))
MAX_TEXT_CHARS = int(os.environ.get("OPENVOICE_MAX_TEXT_CHARS", "2000"))
HF_REPO = os.environ.get("OPENVOICE_HF_REPO", "myshell-ai/OpenVoiceV2")

SUPPORTED_LANGUAGES = ("EN", "EN_NEWEST", "ES", "FR", "ZH", "JP", "KR")
SUPPORTED_CONTROLS = {
    "speakingSpeed": "native_melo_tts_speed",
    "accent": "native_melo_base_speaker",
    "toneColor": "native_openvoice_se",
    "pitch": "optional_ffmpeg_postprocess",
    "emotion": "unsupported_v2",
    "expressiveness": "unsupported_as_native_param",
    "stability": "unsupported",
}


def ensure_dirs() -> None:
    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    CHECKPOINTS_DIR.mkdir(parents=True, exist_ok=True)
