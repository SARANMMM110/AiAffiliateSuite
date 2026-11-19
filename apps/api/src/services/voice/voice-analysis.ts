/**
 * Deterministic local voice-sample analysis from audio bytes.
 * Reports only measurable signal characteristics — not emotion, cloning quality,
 * or pronunciation unless a dedicated ASR engine is wired (not present).
 */

export type VoiceAnalysisReport = {
  engine: "local-signal";
  analyzedAt: string;
  mimeType: string;
  byteSize: number;
  durationSec: number | null;
  sampleRateHz: number | null;
  channels: number | null;
  /** Root-mean-square amplitude 0–1 (PCM WAV only; null otherwise). */
  rmsEnergy: number | null;
  /** Peak absolute amplitude 0–1 (PCM WAV only). */
  peakAmplitude: number | null;
  /** Fraction of frames below quiet threshold (PCM WAV only). */
  quietFrameRatio: number | null;
  /** Heuristic speaking-pace proxy: non-quiet frames / duration (frames/sec). */
  activityRate: number | null;
  qualityFlags: string[];
  /** Explicit honesty notes for the UI. */
  unsupported: string[];
};

function readWavPcm(buffer: Buffer): {
  sampleRate: number;
  channels: number;
  samples: Float32Array;
} | null {
  if (buffer.length < 44) return null;
  if (buffer.toString("ascii", 0, 4) !== "RIFF") return null;
  if (buffer.toString("ascii", 8, 12) !== "WAVE") return null;
  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const next = offset + 8 + size;
    if (id === "fmt " && size >= 16) {
      channels = buffer.readUInt16LE(offset + 10);
      sampleRate = buffer.readUInt32LE(offset + 12);
      bitsPerSample = buffer.readUInt16LE(offset + 22);
    } else if (id === "data") {
      dataOffset = offset + 8;
      dataSize = size;
      break;
    }
    offset = next + (size % 2);
  }
  if (
    dataOffset < 0 ||
    !sampleRate ||
    !channels ||
    bitsPerSample !== 16 ||
    dataOffset + dataSize > buffer.length
  ) {
    return null;
  }
  const sampleCount = Math.floor(dataSize / 2);
  const samples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    samples[i] = buffer.readInt16LE(dataOffset + i * 2) / 32768;
  }
  return { sampleRate, channels, samples };
}

export function analyzeVoiceSample(input: {
  buffer: Buffer;
  mimeType: string;
  durationSec?: number | null;
}): VoiceAnalysisReport {
  const unsupported = [
    "Emotion / expressiveness scoring is not measured by this engine.",
    "Pronunciation and transcription require an ASR provider (not configured).",
    "Background-noise isolation is not claimed.",
  ];
  const qualityFlags: string[] = [];
  const wav = input.mimeType.includes("wav")
    ? readWavPcm(input.buffer)
    : null;

  let rmsEnergy: number | null = null;
  let peakAmplitude: number | null = null;
  let quietFrameRatio: number | null = null;
  let activityRate: number | null = null;
  let sampleRateHz: number | null = null;
  let channels: number | null = null;
  let durationSec = input.durationSec ?? null;

  if (wav) {
    sampleRateHz = wav.sampleRate;
    channels = wav.channels;
    let sumSq = 0;
    let peak = 0;
    let quiet = 0;
    const frame = Math.max(1, Math.floor(wav.sampleRate * 0.02));
    let activeFrames = 0;
    let totalFrames = 0;
    for (let i = 0; i < wav.samples.length; i += 1) {
      const a = Math.abs(wav.samples[i]!);
      sumSq += a * a;
      if (a > peak) peak = a;
    }
    for (let i = 0; i + frame <= wav.samples.length; i += frame) {
      totalFrames += 1;
      let e = 0;
      for (let j = 0; j < frame; j += 1) e += Math.abs(wav.samples[i + j]!);
      const mean = e / frame;
      if (mean < 0.02) quiet += 1;
      else activeFrames += 1;
    }
    rmsEnergy = Math.sqrt(sumSq / Math.max(1, wav.samples.length));
    peakAmplitude = peak;
    quietFrameRatio = totalFrames ? quiet / totalFrames : null;
    durationSec =
      durationSec ?? wav.samples.length / (wav.sampleRate * wav.channels);
    activityRate =
      durationSec && durationSec > 0 ? activeFrames / durationSec : null;

    if ((durationSec ?? 0) < 3) qualityFlags.push("recording_short");
    if ((durationSec ?? 0) >= 8) qualityFlags.push("duration_ok");
    if ((rmsEnergy ?? 0) < 0.01) qualityFlags.push("too_quiet");
    else if ((rmsEnergy ?? 0) > 0.02) qualityFlags.push("level_ok");
    if ((peakAmplitude ?? 0) > 0.98) qualityFlags.push("possible_clipping");
  } else {
    qualityFlags.push("non_wav_limited_metrics");
    if (input.buffer.byteLength < 8_000) qualityFlags.push("recording_short");
    if (input.buffer.byteLength >= 40_000) qualityFlags.push("size_ok");
  }

  return {
    engine: "local-signal",
    analyzedAt: new Date().toISOString(),
    mimeType: input.mimeType,
    byteSize: input.buffer.byteLength,
    durationSec: durationSec != null ? Number(durationSec.toFixed(3)) : null,
    sampleRateHz,
    channels,
    rmsEnergy: rmsEnergy != null ? Number(rmsEnergy.toFixed(4)) : null,
    peakAmplitude:
      peakAmplitude != null ? Number(peakAmplitude.toFixed(4)) : null,
    quietFrameRatio:
      quietFrameRatio != null ? Number(quietFrameRatio.toFixed(4)) : null,
    activityRate: activityRate != null ? Number(activityRate.toFixed(2)) : null,
    qualityFlags,
    unsupported,
  };
}
