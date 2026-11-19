from __future__ import annotations

import shutil
import tempfile
import traceback
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from . import config, engine

app = FastAPI(
    title="AAS Local OpenVoice Engine",
    version="0.1.0",
    description="Free self-hosted personal voice cloning (OpenVoice V2 + MeloTTS, CPU).",
)


class SynthesizeBody(BaseModel):
    text: str = Field(min_length=1, max_length=config.MAX_TEXT_CHARS)
    voiceId: str = Field(min_length=1, max_length=200)
    language: str = "EN"
    speakingSpeed: float = Field(default=1.0, ge=0.5, le=2.0)
    accent: str | None = "EN-US"
    pitch: float = Field(default=0.0, ge=-1.0, le=1.0)


@app.on_event("startup")
def _startup() -> None:
    config.ensure_dirs()
    import os

    # Default: warm converter on startup so /health becomes ready quickly.
    # Set OPENVOICE_EAGER_LOAD=0 to defer until first prepare/synthesize.
    eager = os.environ.get("OPENVOICE_EAGER_LOAD", "1").strip().lower()
    if eager not in ("0", "false", "no"):
        try:
            engine.load_models()
        except Exception:  # noqa: BLE001
            # Health endpoint will report error; do not crash process.
            pass


@app.get("/health")
def health():
    return engine.health()


@app.post("/prepare-voice")
async def prepare_voice(
    audio: UploadFile = File(...),
    voiceId: str | None = Form(default=None),
):
    suffix = Path(audio.filename or "ref.wav").suffix or ".wav"
    if suffix.lower() not in {".wav", ".mp3", ".webm", ".ogg", ".m4a", ".flac", ".mp4"}:
        raise HTTPException(400, f"Unsupported audio format: {suffix}")
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix, dir=config.TMP_DIR) as tmp:
            shutil.copyfileobj(audio.file, tmp)
            tmp_path = Path(tmp.name)
        result = engine.prepare_voice(tmp_path, voice_id=voiceId)
        # Smoke synthesis required before READY (caller also re-tests).
        smoke = engine.synthesize(
            text="Hello. This is a personal voice readiness check.",
            voice_id=result.voice_id,
            language="EN",
            speed=1.0,
            accent="EN-US",
            pitch=0.0,
        )
        return {
            "voiceId": result.voice_id,
            "sampleRate": result.sample_rate,
            "smokeTestPath": smoke.output_path,
            "smokeDurationMs": smoke.duration_ms,
            "engine": "openvoice_v2",
            "cloningMode": "reference_tone_color_embedding",
            "note": "No per-user neural fine-tune — reference speaker embedding + MeloTTS base.",
        }
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(500, f"prepare-voice failed: {exc}") from exc
    finally:
        try:
            if "tmp_path" in locals() and tmp_path.exists():
                tmp_path.unlink(missing_ok=True)
        except Exception:  # noqa: BLE001
            pass


@app.post("/synthesize")
def synthesize(body: SynthesizeBody):
    try:
        result = engine.synthesize(
            text=body.text,
            voice_id=body.voiceId,
            language=body.language,
            speed=body.speakingSpeed,
            accent=body.accent,
            pitch=body.pitch,
        )
        return FileResponse(
            result.output_path,
            media_type=result.mime_type,
            filename=f"{body.voiceId}.wav",
            headers={
                "X-Duration-Ms": str(result.duration_ms),
                "X-Sample-Rate": str(result.sample_rate),
                "X-Engine": "openvoice_v2",
            },
        )
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        raise HTTPException(500, f"synthesize failed: {exc}") from exc


@app.delete("/voices/{voice_id}")
def delete_voice(voice_id: str):
    ok = engine.delete_voice(voice_id)
    return {"deleted": ok, "voiceId": voice_id}


@app.get("/")
def root():
    return JSONResponse(
        {
            "service": "aas-local-openvoice",
            "docs": "/docs",
            "health": "/health",
        }
    )


def main() -> None:
    import uvicorn

    uvicorn.run(
        "app.server:app",
        host=config.HOST,
        port=config.PORT,
        reload=False,
        workers=1,
    )


if __name__ == "__main__":
    main()
