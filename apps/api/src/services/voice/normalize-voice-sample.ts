import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { env } from "../../config/env.js";
import { extensionForMime } from "../rendering/media-extensions.js";

export class VoiceSampleNormalizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VoiceSampleNormalizeError";
  }
}

function isAlreadyWav(mimeType: string, buffer: Buffer): boolean {
  const mime = mimeType.toLowerCase();
  if (!mime.includes("wav") && !mime.includes("wave")) return false;
  return (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WAVE"
  );
}

function runFfmpeg(
  ffmpegBin: string,
  args: string[],
  timeoutMs = 60_000,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegBin, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(
        new VoiceSampleNormalizeError(
          `ffmpeg timed out while normalizing voice sample`,
        ),
      );
    }, timeoutMs);
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) resolve();
      else {
        reject(
          new VoiceSampleNormalizeError(
            `ffmpeg failed (${code}): ${stderr.slice(0, 400)}`,
          ),
        );
      }
    });
  });
}

/**
 * Convert browser recordings (webm/ogg/mp3/…) to 16-bit PCM WAV and
 * loudness-normalize speech so OpenVoice tone-color extraction gets a
 * consistent, audible reference (quiet takes used to produce weak clones).
 */
export async function normalizeVoiceSampleToWav(input: {
  buffer: Buffer;
  mimeType: string;
  originalName?: string;
  /** When true (default for training), always re-encode with loudness boost. */
  forTraining?: boolean;
}): Promise<{
  buffer: Buffer;
  mimeType: "audio/wav";
  originalName: string;
  converted: boolean;
}> {
  if (!input.buffer?.byteLength) {
    throw new VoiceSampleNormalizeError("Voice sample is empty");
  }

  const baseName = (input.originalName || "sample")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  const forTraining = input.forTraining !== false;

  if (!forTraining && isAlreadyWav(input.mimeType, input.buffer)) {
    return {
      buffer: input.buffer,
      mimeType: "audio/wav",
      originalName: `${baseName || "sample"}.wav`,
      converted: false,
    };
  }

  const ffmpegBin = env().FFMPEG_PATH;
  const alreadyWav = isAlreadyWav(input.mimeType, input.buffer);
  const ext = alreadyWav
    ? "wav"
    : extensionForMime(input.mimeType, "audio");
  const root = await mkdtemp(path.join(tmpdir(), "aas-voice-norm-"));
  const inputPath = path.join(root, `input.${ext === "bin" ? "webm" : ext}`);
  const outputPath = path.join(root, "output.wav");

  try {
    await writeFile(inputPath, input.buffer);
    // Trim edge silence and lift speech level without hard clipping.
    // dynaudnorm is single-pass and safer for short browser clips than two-pass loudnorm.
    const filters = forTraining
      ? "silenceremove=start_periods=1:start_duration=0.15:start_threshold=-40dB:detection=peak,silenceremove=stop_periods=1:stop_duration=0.25:stop_threshold=-40dB:detection=peak,dynaudnorm=f=150:g=15:p=0.9,aresample=16000"
      : "aresample=16000";
    await runFfmpeg(ffmpegBin, [
      "-y",
      "-i",
      inputPath,
      "-af",
      filters,
      "-ac",
      "1",
      "-ar",
      "16000",
      "-c:a",
      "pcm_s16le",
      outputPath,
    ]);
    const wav = await readFile(outputPath);
    if (wav.byteLength < 44) {
      throw new VoiceSampleNormalizeError(
        "Normalized WAV is empty or invalid",
      );
    }
    return {
      buffer: wav,
      mimeType: "audio/wav",
      originalName: `${baseName || "sample"}.wav`,
      converted: !alreadyWav || forTraining,
    };
  } catch (err) {
    if (err instanceof VoiceSampleNormalizeError) throw err;
    throw new VoiceSampleNormalizeError(
      err instanceof Error
        ? `Could not normalize voice sample: ${err.message}`
        : "Could not normalize voice sample",
    );
  } finally {
    await rm(root, { recursive: true, force: true }).catch(() => undefined);
  }
}
