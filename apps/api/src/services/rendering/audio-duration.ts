import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { env } from "../../config/env.js";
import { probeMediaFile, type MediaProbeResult } from "./ffmpeg.renderer.js";
import { extensionForMime } from "./media-extensions.js";

export class AudioDurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AudioDurationError";
  }
}

export type AudioProbeFn = (
  filePath: string,
  ffmpegBin?: string,
) => Promise<MediaProbeResult>;

/**
 * Normalize probed duration. Rejects null, NaN, Infinity, and non-positive values.
 * Does not invent a substitute duration.
 */
export function normalizeDurationSec(raw: number | null | undefined): number {
  if (raw == null || !Number.isFinite(raw) || raw <= 0) {
    throw new AudioDurationError(
      "Audio duration is missing, non-finite, or not positive",
    );
  }
  return Math.round(raw * 1000) / 1000;
}

/**
 * Measure duration of in-memory audio bytes via FFprobe/FFmpeg (no network).
 * Temporary files are always cleaned up.
 */
export async function measureAudioDurationSec(
  bytes: Buffer,
  mimeType: string,
  options?: {
    ffmpegPath?: string;
    probe?: AudioProbeFn;
  },
): Promise<number> {
  if (!bytes || bytes.byteLength < 16) {
    throw new AudioDurationError("Audio payload is empty or too small");
  }

  const probe = options?.probe ?? probeMediaFile;
  const ffmpegPath = options?.ffmpegPath ?? env().FFMPEG_PATH;
  const ext = extensionForMime(mimeType, "audio");
  const root = await mkdtemp(path.join(tmpdir(), "aas-audio-dur-"));
  const filePath = path.join(root, `sample.${ext}`);

  try {
    await writeFile(filePath, bytes);
    const probed = await probe(filePath, ffmpegPath);
    return normalizeDurationSec(probed.durationSec);
  } catch (err) {
    if (err instanceof AudioDurationError) throw err;
    throw new AudioDurationError(
      err instanceof Error
        ? `Failed to probe audio duration: ${err.message}`
        : "Failed to probe audio duration",
    );
  } finally {
    await rm(root, { recursive: true, force: true }).catch(() => undefined);
  }
}
