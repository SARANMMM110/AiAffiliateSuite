import { describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import {
  AudioDurationError,
  measureAudioDurationSec,
  normalizeDurationSec,
} from "./audio-duration.js";
import { isFfmpegAvailable } from "./ffmpeg.renderer.js";

function silentWav(durationSec = 0.5): Buffer {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}

describe("normalizeDurationSec", () => {
  it("accepts finite positive durations", () => {
    expect(normalizeDurationSec(1.23456)).toBe(1.235);
    expect(normalizeDurationSec(0.001)).toBe(0.001);
  });

  it("rejects missing, non-finite, and non-positive values", () => {
    expect(() => normalizeDurationSec(null)).toThrow(AudioDurationError);
    expect(() => normalizeDurationSec(undefined)).toThrow(AudioDurationError);
    expect(() => normalizeDurationSec(0)).toThrow(AudioDurationError);
    expect(() => normalizeDurationSec(-1)).toThrow(AudioDurationError);
    expect(() => normalizeDurationSec(Number.NaN)).toThrow(AudioDurationError);
    expect(() => normalizeDurationSec(Number.POSITIVE_INFINITY)).toThrow(
      AudioDurationError,
    );
  });
});

describe("measureAudioDurationSec", () => {
  it("rejects empty or tiny payloads without inventing duration", async () => {
    await expect(
      measureAudioDurationSec(Buffer.alloc(0), "audio/wav"),
    ).rejects.toBeInstanceOf(AudioDurationError);
    await expect(
      measureAudioDurationSec(Buffer.alloc(8), "audio/mpeg"),
    ).rejects.toBeInstanceOf(AudioDurationError);
  });

  it("rejects when probe returns null duration", async () => {
    await expect(
      measureAudioDurationSec(silentWav(0.4), "audio/wav", {
        probe: async () => ({
          durationSec: null,
          hasVideo: false,
          hasAudio: true,
          formatName: "wav",
          sizeBytes: 100,
        }),
      }),
    ).rejects.toBeInstanceOf(AudioDurationError);
  });

  it("rejects when probe throws", async () => {
    await expect(
      measureAudioDurationSec(silentWav(0.4), "audio/wav", {
        probe: async () => {
          throw new Error("ffprobe missing");
        },
      }),
    ).rejects.toMatchObject({
      name: "AudioDurationError",
      message: expect.stringContaining("Failed to probe"),
    });
  });

  it("returns probed duration when injected probe succeeds (MP3 MIME path)", async () => {
    const duration = await measureAudioDurationSec(
      Buffer.alloc(64, 1),
      "audio/mpeg",
      {
        probe: async (filePath) => {
          expect(filePath.endsWith(".mp3")).toBe(true);
          return {
            durationSec: 2.25,
            hasVideo: false,
            hasAudio: true,
            formatName: "mp3",
            sizeBytes: 64,
          };
        },
      },
    );
    expect(duration).toBe(2.25);
  });

  it("measures real WAV duration when FFmpeg/FFprobe is available", async () => {
    if (!(await isFfmpegAvailable(env().FFMPEG_PATH))) {
      return;
    }
    const duration = await measureAudioDurationSec(
      silentWav(0.6),
      "audio/wav",
    );
    expect(duration).toBeGreaterThan(0.4);
    expect(duration).toBeLessThan(1.0);
  });

  it("rejects invalid bytes that cannot be probed as audio when FFmpeg is available", async () => {
    if (!(await isFfmpegAvailable(env().FFMPEG_PATH))) {
      return;
    }
    await expect(
      measureAudioDurationSec(
        Buffer.from("this-is-not-audio-data-at-all!!"),
        "audio/mpeg",
      ),
    ).rejects.toBeInstanceOf(AudioDurationError);
  });
});
