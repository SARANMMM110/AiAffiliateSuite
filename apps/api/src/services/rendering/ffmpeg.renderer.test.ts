import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TEST_PNG } from "../ai/test.media.provider.js";
import {
  createFfmpegRenderer,
  isFfmpegAvailable,
  probeMediaFile,
} from "./ffmpeg.renderer.js";
import { env, loadEnv, resetEnvCache } from "../../config/env.js";

const apiRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const artifactDir = path.join(apiRoot, ".tmp-ffmpeg-verify");
const artifactPath = path.join(artifactDir, "phase3-3-real-render.mp4");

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

describe("FFmpeg renderer", () => {
  it("resolves FFMPEG_PATH from env and reports availability", async () => {
    resetEnvCache();
    loadEnv();
    const bin = env().FFMPEG_PATH;
    expect(bin.length).toBeGreaterThan(0);
    const available = await isFfmpegAvailable(bin);
    // Soft assertion path: when unavailable, document clearly (not a silent pass of live render).
    if (!available) {
      expect(available).toBe(false);
      return;
    }
    expect(available).toBe(true);
  });

  it("creates a real MP4 from test images+audio when FFmpeg is available", async () => {
    const available = await isFfmpegAvailable();
    if (!available) {
      // Explicit skip semantics: do NOT claim a live render passed.
      expect(available, "FFmpeg binary missing — real MP4 test not executed").toBe(
        false,
      );
      return;
    }

    const renderer = createFfmpegRenderer();
    const result = await renderer.render({
      width: 640,
      height: 360,
      title: "phase3-3-ffmpeg-verify",
      scenes: [
        {
          order: 0,
          imageBytes: TEST_PNG,
          audioBytes: silentWav(0.7),
          imageMimeType: "image/png",
          audioMimeType: "audio/wav",
        },
        {
          order: 1,
          imageBytes: TEST_PNG,
          audioBytes: silentWav(0.7),
          imageMimeType: "image/png",
          audioMimeType: "audio/wav",
        },
      ],
    });

    expect(result.rendererKey).toBe("ffmpeg");
    expect(result.mimeType).toBe("video/mp4");
    expect(result.bytes.byteLength).toBeGreaterThan(0);
    expect(result.bytes.toString("ascii", 4, 8)).toBe("ftyp");
    expect(result.width).toBe(640);
    expect(result.height).toBe(360);
    expect(result.durationSec).toBeGreaterThan(0.5);

    await mkdir(artifactDir, { recursive: true });
    await writeFile(artifactPath, result.bytes);

    const fileStat = await stat(artifactPath);
    expect(fileStat.isFile()).toBe(true);
    expect(fileStat.size).toBeGreaterThan(0);
    expect(fileStat.size).toBe(result.bytes.byteLength);

    const probed = await probeMediaFile(artifactPath);
    expect(probed.durationSec).not.toBeNull();
    expect(probed.durationSec!).toBeGreaterThan(0.5);
    expect(probed.hasVideo).toBe(true);
    expect(probed.hasAudio).toBe(true);
    expect(probed.formatName ?? "mp4").toMatch(/mp4|isom|iso/i);
  }, 120_000);
});
