# Phase 9.12.02 — Recording Implementation

## Objective

Real browser microphone capture with validation, playback, and authenticated upload.

## Implementation

- MediaRecorder + getUserMedia
- Live AnalyserNode waveform (not fake CSS animation)
- Pause/resume when MediaRecorder supports it
- Local checks: duration, size, RMS level heuristics
- Upload via `POST /api/voices/:id/train` (multipart `sample`)
- Backend MIME/size validation + storage put + analysis + job enqueue

## Honesty

Does not claim background-noise metering or pronunciation accuracy.

## Errors handled

Permission denied, unsupported browser, empty/short audio, upload failure, missing consent, wrong profile type (built-in).
