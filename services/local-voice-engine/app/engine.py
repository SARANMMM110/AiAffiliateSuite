from __future__ import annotations

import json
import shutil
import sys
import threading
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import torch

from . import config

_lock = threading.Lock()
_state: dict[str, Any] = {
    "ready": False,
    "loading": False,
    "error": None,
    "device": config.DEVICE,
    "converter": None,
    "melo_cache": {},
}


@dataclass
class PrepareResult:
    voice_id: str
    se_path: str
    reference_path: str
    sample_rate: int


@dataclass
class SynthResult:
    output_path: str
    duration_ms: int
    sample_rate: int
    mime_type: str = "audio/wav"


def _ensure_openvoice_on_path() -> None:
    src = str(config.OPENVOICE_SRC)
    if src not in sys.path:
        sys.path.insert(0, src)


def ensure_checkpoints() -> None:
    """Download OpenVoice V2 converter + SE embeddings from Hugging Face if missing."""
    converter = config.CHECKPOINTS_DIR / "converter" / "checkpoint.pth"
    if converter.is_file():
        return
    from huggingface_hub import snapshot_download

    config.ensure_dirs()
    snapshot_download(
        repo_id=config.HF_REPO,
        local_dir=str(config.CHECKPOINTS_DIR),
        local_dir_use_symlinks=False,
        allow_patterns=[
            "converter/*",
            "base_speakers/ses/*",
            "README*",
            "LICENSE*",
            "*.json",
        ],
    )
    if not converter.is_file():
        # Some HF layouts nest under checkpoints_v2/
        nested = config.CHECKPOINTS_DIR / "checkpoints_v2" / "converter" / "checkpoint.pth"
        if nested.is_file():
            # Flatten into expected layout
            for name in ("converter", "base_speakers"):
                src = config.CHECKPOINTS_DIR / "checkpoints_v2" / name
                dst = config.CHECKPOINTS_DIR / name
                if src.exists() and not dst.exists():
                    shutil.copytree(src, dst)
        if not converter.is_file():
            raise RuntimeError(
                f"OpenVoice V2 converter checkpoint missing after download: {converter}"
            )


def load_models() -> None:
    with _lock:
        if _state["ready"]:
            return
        if _state["loading"]:
            return
        _state["loading"] = True
        _state["error"] = None
    try:
        config.ensure_dirs()
        ensure_checkpoints()
        _ensure_openvoice_on_path()
        from openvoice.api import ToneColorConverter

        device = config.DEVICE
        ckpt_converter = config.CHECKPOINTS_DIR / "converter"
        # Base class only accepts (config_path, device=...). Disable watermark after init
        # to avoid wavmark download failures on offline/CPU hosts.
        converter = ToneColorConverter(
            str(ckpt_converter / "config.json"),
            device=device,
        )
        converter.watermark_model = None
        converter.load_ckpt(str(ckpt_converter / "checkpoint.pth"))
        with _lock:
            _state["converter"] = converter
            _state["ready"] = True
            _state["loading"] = False
            _state["device"] = device
    except Exception as exc:  # noqa: BLE001 — surface to health endpoint
        with _lock:
            _state["ready"] = False
            _state["loading"] = False
            _state["error"] = str(exc)
        raise


def health() -> dict[str, Any]:
    converter_ckpt = config.CHECKPOINTS_DIR / "converter" / "checkpoint.pth"
    return {
        # Process is healthy when no hard error — models may still be lazy-loaded.
        "ok": _state["error"] is None,
        "ready": bool(_state["ready"]),
        "loading": bool(_state["loading"]),
        "error": _state["error"],
        "device": _state["device"],
        "checkpointsPresent": converter_ckpt.is_file(),
        "engine": "openvoice_v2",
        "base_tts": "melo_tts",
        "supportedLanguages": list(config.SUPPORTED_LANGUAGES),
        "supportedControls": config.SUPPORTED_CONTROLS,
        "checkpointsDir": str(config.CHECKPOINTS_DIR),
    }


def _voice_paths(voice_id: str) -> tuple[Path, Path, Path]:
    safe = "".join(c for c in voice_id if c.isalnum() or c in ("-", "_", ":")).replace(
        ":", "_"
    )
    base = config.VOICES_DIR / safe
    return base.with_suffix(".pth"), base.with_suffix(".wav"), base.with_suffix(".json")


def _normalize_reference_wav(src: Path, dest_wav: Path) -> Path:
    """Convert any supported recording to mono WAV via pydub/ffmpeg.

    Also trims edge silence and lifts quiet takes toward a target loudness so
    OpenVoice tone-color extraction gets a usable speech embedding.
    """
    from pydub import AudioSegment
    from pydub.silence import detect_nonsilent

    audio = AudioSegment.from_file(str(src))
    audio = audio.set_channels(1).set_frame_rate(22050)
    if len(audio) < 1500:
        raise ValueError("Reference recording is too short (need at least ~1.5 seconds)")
    if len(audio) > 120_000:
        audio = audio[:120_000]  # cap ~2 minutes for CPU safety

    # Drop long leading/trailing silence that dilutes SE extraction.
    nonsilent = detect_nonsilent(
        audio,
        min_silence_len=200,
        silence_thresh=audio.dBFS - 16,
        seek_step=20,
    )
    if nonsilent:
        start = max(0, nonsilent[0][0] - 120)
        end = min(len(audio), nonsilent[-1][1] + 180)
        audio = audio[start:end]

    # Target ~-20 dBFS; skip huge boosts that would explode near-empty noise.
    if audio.dBFS > -70:
        change = -20.0 - audio.dBFS
        change = max(-12.0, min(18.0, change))
        audio = audio.apply_gain(change)

    if len(audio) < 1500:
        raise ValueError("Reference recording is too short after silence trim")

    dest_wav.parent.mkdir(parents=True, exist_ok=True)
    audio.export(str(dest_wav), format="wav")
    return dest_wav


def prepare_voice(reference_audio: Path, voice_id: str | None = None) -> PrepareResult:
    if not _state["ready"]:
        load_models()
    converter = _state["converter"]
    if converter is None:
        raise RuntimeError("Tone color converter not loaded")

    vid = voice_id or f"openvoice_{uuid.uuid4().hex}"
    se_path, ref_path, meta_path = _voice_paths(vid)

    with _lock:
        # Normalize reference to WAV locally (never uploaded to cloud APIs).
        wav_ref = _normalize_reference_wav(reference_audio, ref_path)
        # Direct tone-color embedding — avoids Whisper/CUDA VAD path on CPU hosts.
        target_se = converter.extract_se(str(wav_ref), se_save_path=str(se_path))
        torch.save(target_se.detach().cpu(), str(se_path))
        meta = {
            "voiceId": vid,
            "audioName": wav_ref.name,
            "createdAt": time.time(),
            "referenceFile": wav_ref.name,
            "engine": "openvoice_v2",
            "extraction": "direct_ref_enc",
        }
        meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    return PrepareResult(
        voice_id=vid,
        se_path=str(se_path),
        reference_path=str(ref_path),
        sample_rate=22050,
    )


def _get_melo(language: str):
    lang = language.upper()
    if lang not in config.SUPPORTED_LANGUAGES:
        raise ValueError(
            f"Language '{language}' is not natively supported by OpenVoice V2 / MeloTTS. "
            f"Supported: {', '.join(config.SUPPORTED_LANGUAGES)}"
        )
    cache = _state["melo_cache"]
    if lang in cache:
        return cache[lang]
    from melo.api import TTS

    # Lazy single-language load — avoid holding all languages in RAM.
    model = TTS(language=lang, device=config.DEVICE)
    cache[lang] = model
    # Keep only one language resident to protect 16GB machines.
    for key in list(cache.keys()):
        if key != lang:
            del cache[key]
    return model


def _spk_items(spk2id) -> list[tuple[str, int]]:
    if isinstance(spk2id, dict):
        return [(str(k), int(v)) for k, v in spk2id.items()]
    if hasattr(spk2id, "items"):
        try:
            return [(str(k), int(v)) for k, v in spk2id.items()]
        except Exception:
            pass
    raw = getattr(spk2id, "__dict__", None) or {}
    return [(str(k), int(v)) for k, v in raw.items() if not str(k).startswith("_")]


def _resolve_speaker(model, accent: str | None) -> tuple[int, str]:
    items = _spk_items(model.hps.data.spk2id)
    if not items:
        raise RuntimeError("MeloTTS speaker map is empty")
    lookup = {name: sid for name, sid in items}
    if accent:
        key = accent.replace("-", "_")
        for candidate in (accent, key, accent.upper(), key.upper(), accent.lower(), key.lower()):
            if candidate in lookup:
                return lookup[candidate], candidate
        normalized = accent.lower().replace("-", "_")
        for name, sid in items:
            if name.lower().replace("-", "_") == normalized:
                return sid, name
    for preferred in ("EN-US", "EN_US", "en-us", "EN-Default", "EN"):
        if preferred in lookup:
            return lookup[preferred], preferred
    name, sid = items[0]
    return sid, name


def synthesize(
    *,
    text: str,
    voice_id: str,
    language: str = "EN",
    speed: float = 1.0,
    accent: str | None = "EN-US",
    pitch: float = 0.0,
) -> SynthResult:
    if not text or not text.strip():
        raise ValueError("Text is required")
    if len(text) > config.MAX_TEXT_CHARS:
        raise ValueError(f"Text exceeds {config.MAX_TEXT_CHARS} characters")
    if not _state["ready"]:
        load_models()
    converter = _state["converter"]
    if converter is None:
        raise RuntimeError("Tone color converter not loaded")

    se_path, _ref_path, _meta_path = _voice_paths(voice_id)
    if not se_path.is_file():
        raise FileNotFoundError(
            f"Personal voice embedding not found for id '{voice_id}'. Prepare the voice first."
        )

    target_se = torch.load(str(se_path), map_location=config.DEVICE)
    model = _get_melo(language)
    speaker_id, speaker_key = _resolve_speaker(model, accent)
    speaker_key_file = speaker_key.lower().replace("_", "-")
    source_se_path = (
        config.CHECKPOINTS_DIR / "base_speakers" / "ses" / f"{speaker_key_file}.pth"
    )
    if not source_se_path.is_file():
        # Try alternate naming
        alt = list((config.CHECKPOINTS_DIR / "base_speakers" / "ses").glob("*.pth"))
        raise FileNotFoundError(
            f"Missing source speaker embedding {source_se_path}. Available: {[p.name for p in alt]}"
        )
    source_se = torch.load(str(source_se_path), map_location=config.DEVICE)

    config.ensure_dirs()
    job = uuid.uuid4().hex
    tmp_src = config.TMP_DIR / f"{job}_src.wav"
    tmp_out = config.TMP_DIR / f"{job}_out.wav"

    started = time.perf_counter()
    with _lock:
        # MeloTTS → base speech
        if torch.backends.mps.is_available() and config.DEVICE == "cpu":
            torch.backends.mps.is_available = lambda: False  # type: ignore[method-assign]
        model.tts_to_file(text, speaker_id, str(tmp_src), speed=float(speed))
        converter.convert(
            audio_src_path=str(tmp_src),
            src_se=source_se,
            tgt_se=target_se,
            output_path=str(tmp_out),
            message="@AAS",
        )

    out_path = tmp_out
    if abs(pitch) > 0.01:
        out_path = _apply_pitch(tmp_out, pitch)

    duration_ms = int((time.perf_counter() - started) * 1000)
    # Probe duration via soundfile when available
    try:
        import soundfile as sf

        info = sf.info(str(out_path))
        audio_ms = int(info.duration * 1000)
    except Exception:  # noqa: BLE001
        audio_ms = duration_ms

    return SynthResult(
        output_path=str(out_path),
        duration_ms=audio_ms,
        sample_rate=22050,
        mime_type="audio/wav",
    )


def _apply_pitch(wav_path: Path, pitch: float) -> Path:
    """Optional FFmpeg pitch shift. pitch in [-1,1] → factor ~[0.9, 1.1]."""
    import subprocess

    factor = max(0.85, min(1.15, 1.0 + (pitch * 0.1)))
    out = wav_path.with_name(wav_path.stem + "_pitch.wav")
    # asetrate + aresample keeps duration roughly stable via atempo inverse
    filter_complex = (
        f"asetrate=22050*{factor},aresample=22050,atempo={1/factor:.5f}"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(wav_path),
        "-af",
        filter_complex,
        str(out),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0 or not out.is_file():
        return wav_path
    return out


def delete_voice(voice_id: str) -> bool:
    se_path, ref_path, meta_path = _voice_paths(voice_id)
    deleted = False
    for path in (se_path, ref_path, meta_path):
        if path.is_file():
            path.unlink()
            deleted = True
    return deleted
