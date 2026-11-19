"""CPU smoke test: MeloTTS base → OpenVoice SE → convert. No cloud APIs."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "vendor" / "OpenVoice"))

from app import config, engine


def main() -> None:
    config.ensure_dirs()
    engine.load_models()
    print("health", engine.health())

    # Self-generated reference (not another person's voice).
    from melo.api import TTS

    ref = config.TMP_DIR / "smoke_reference.wav"
    model = TTS(language="EN", device=config.DEVICE)
    spk = model.hps.data.spk2id
    # MeloTTS may expose spk2id as HParams, dict, or mapping.
    if hasattr(spk, "get"):
        speaker_id = int(spk.get("EN-US") or next(iter(spk.values())))
    elif hasattr(spk, "__getitem__"):
        try:
            speaker_id = int(spk["EN-US"])
        except Exception:
            speaker_id = int(next(iter(dict(spk).values())))
    else:
        speaker_id = int(next(iter(vars(spk).values())))
    model.tts_to_file(
        "Hello. This is my own reference recording for a local smoke test.",
        speaker_id,
        str(ref),
        speed=1.0,
    )
    print("reference written", ref, "bytes", ref.stat().st_size)

    prepared = engine.prepare_voice(ref, voice_id="smoke_openvoice_cpu")
    print("prepared", prepared)

    synth = engine.synthesize(
        text="The quick brown fox jumps over the lazy dog. Personal voice ready.",
        voice_id=prepared.voice_id,
        language="EN",
        speed=1.0,
        accent="EN-US",
        pitch=0.0,
    )
    out = Path(synth.output_path)
    print("synth", synth)
    assert out.is_file() and out.stat().st_size > 1000, "output audio missing/too small"
    print("SMOKE_OK", out)


if __name__ == "__main__":
    main()
