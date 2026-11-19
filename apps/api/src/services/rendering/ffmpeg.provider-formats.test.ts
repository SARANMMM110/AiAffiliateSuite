import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import { TEST_PNG } from "../ai/test.media.provider.js";
import {
  createFfmpegRenderer,
  isFfmpegAvailable,
  probeMediaFile,
} from "./ffmpeg.renderer.js";

/**
 * Proves FFmpeg can consume the MIME shapes returned by live providers
 * (PNG/JPEG stills + MP3 speech) without making paid API calls.
 * Generates a silent MP3 locally with FFmpeg when the binary is available.
 */

function silentWav(durationSec = 0.6): Buffer {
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

async function wavToMp3(wav: Buffer): Promise<Buffer> {
  const root = await mkdtemp(path.join(tmpdir(), "aas-mp3-"));
  const wavPath = path.join(root, "in.wav");
  const mp3Path = path.join(root, "out.mp3");
  await writeFile(wavPath, wav);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      env().FFMPEG_PATH,
      ["-y", "-i", wavPath, "-codec:a", "libmp3lame", "-q:a", "9", mp3Path],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let stderr = "";
    child.stderr.on("data", (c) => {
      stderr += String(c);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`mp3 encode failed: ${stderr.slice(0, 300)}`));
    });
  });
  try {
    return await readFile(mp3Path);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

describe("FFmpeg + live provider asset formats (no paid calls)", () => {
  it(
    "renders MP4 from PNG + MP3 (OpenAI/ElevenLabs speech shape)",
    async () => {
      if (!(await isFfmpegAvailable())) {
        expect(await isFfmpegAvailable()).toBe(false);
        return;
      }

      const mp3 = await wavToMp3(silentWav(0.7));
      expect(mp3.byteLength).toBeGreaterThan(32);

      const result = await createFfmpegRenderer().render({
        width: 640,
        height: 360,
        scenes: [
          {
            order: 0,
            imageBytes: TEST_PNG,
            audioBytes: mp3,
            imageMimeType: "image/png",
            audioMimeType: "audio/mpeg",
          },
        ],
      });

      expect(result.rendererKey).toBe("ffmpeg");
      expect(result.bytes.toString("ascii", 4, 8)).toBe("ftyp");
      expect(result.durationSec).toBeGreaterThan(0.3);

      const root = await mkdtemp(path.join(tmpdir(), "aas-fmt-"));
      const out = path.join(root, "out.mp4");
      try {
        await writeFile(out, result.bytes);
        const probed = await probeMediaFile(out);
        expect(probed.hasVideo).toBe(true);
        expect(probed.hasAudio).toBe(true);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
    120_000,
  );
});
