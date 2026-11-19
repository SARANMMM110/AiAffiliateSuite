import { spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { env } from "../../config/env.js";
import { extensionForMime } from "./media-extensions.js";
import type { VideoRenderer } from "./types.js";

async function run(
  cmd: string,
  args: string[],
  options?: { allowNonZero?: boolean; timeoutMs?: number },
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  const timeoutMs = options?.timeoutMs ?? env().FFMPEG_RENDER_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            if (settled) return;
            settled = true;
            child.kill("SIGKILL");
            reject(
              new Error(
                `ffmpeg timed out after ${timeoutMs}ms (command: ${path.basename(cmd)})`,
              ),
            );
          }, timeoutMs)
        : null;
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (code === 0 || options?.allowNonZero) {
        resolve({ stdout, stderr, code });
      } else {
        reject(new Error(`ffmpeg failed (${code}): ${stderr.slice(0, 500)}`));
      }
    });
  });
}

function resolveSiblingBinary(ffmpegBin: string, tool: "ffprobe"): string {
  const normalized = ffmpegBin.replace(/\\/g, "/");
  const base = path.basename(normalized).toLowerCase();
  if (base === "ffmpeg" || base === "ffmpeg.exe") {
    const dir = path.dirname(ffmpegBin);
    if (dir && dir !== "." && dir !== ffmpegBin) {
      const candidate =
        process.platform === "win32"
          ? path.join(dir, `${tool}.exe`)
          : path.join(dir, tool);
      return candidate;
    }
  }
  return process.platform === "win32" ? `${tool}.exe` : tool;
}

export async function isFfmpegAvailable(bin = env().FFMPEG_PATH): Promise<boolean> {
  try {
    await run(bin, ["-version"]);
    return true;
  } catch {
    return false;
  }
}

export type MediaProbeResult = {
  durationSec: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
  formatName: string | null;
  sizeBytes: number | null;
};

/**
 * Probe a media file with ffprobe (preferred) or ffmpeg -i fallback.
 * Used by the renderer and by integration tests — no network / paid APIs.
 */
export async function probeMediaFile(
  filePath: string,
  ffmpegBin = env().FFMPEG_PATH,
): Promise<MediaProbeResult> {
  const ffprobeBin = resolveSiblingBinary(ffmpegBin, "ffprobe");
  try {
    await access(ffprobeBin);
    const { stdout } = await run(ffprobeBin, [
      "-v",
      "error",
      "-show_entries",
      "format=duration,format_name,size:stream=codec_type",
      "-of",
      "json",
      filePath,
    ]);
    const json = JSON.parse(stdout) as {
      format?: { duration?: string; format_name?: string; size?: string };
      streams?: Array<{ codec_type?: string }>;
    };
    const streams = json.streams ?? [];
    return {
      durationSec: json.format?.duration ? Number(json.format.duration) : null,
      hasVideo: streams.some((s) => s.codec_type === "video"),
      hasAudio: streams.some((s) => s.codec_type === "audio"),
      formatName: json.format?.format_name ?? null,
      sizeBytes: json.format?.size ? Number(json.format.size) : null,
    };
  } catch {
    // Fallback: ffmpeg -i prints metadata to stderr and exits non-zero.
    const { stderr, stdout } = await run(
      ffmpegBin,
      ["-i", filePath],
      { allowNonZero: true },
    );
    const text = `${stdout}\n${stderr}`;
    const match = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    let durationSec: number | null = null;
    if (match) {
      durationSec =
        Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
    }
    return {
      durationSec,
      hasVideo: /Video:\s/i.test(text),
      hasAudio: /Audio:\s/i.test(text),
      formatName: null,
      sizeBytes: null,
    };
  }
}

async function probeDurationSec(
  bin: string,
  filePath: string,
): Promise<number | null> {
  const probed = await probeMediaFile(filePath, bin);
  return probed.durationSec;
}

export function createFfmpegRenderer(): VideoRenderer {
  return {
    key: "ffmpeg",
    isConfigured: () => true,
    async render(input) {
      if (!(await isFfmpegAvailable())) {
        throw new Error(
          `FFmpeg binary not found at "${env().FFMPEG_PATH}". Install FFmpeg or set FFMPEG_PATH.`,
        );
      }

      const root = await mkdtemp(path.join(tmpdir(), "aas-render-"));
      try {
        const listPath = path.join(root, "concat.txt");
        const segmentPaths: string[] = [];

        for (const [index, scene] of input.scenes.entries()) {
          const imgExt = extensionForMime(scene.imageMimeType, "image");
          const audExt = extensionForMime(scene.audioMimeType, "audio");
          const imgPath = path.join(root, `img-${index}.${imgExt}`);
          const audPath = path.join(root, `aud-${index}.${audExt}`);
          const segPath = path.join(root, `seg-${index}.mp4`);
          await writeFile(imgPath, scene.imageBytes);
          await writeFile(audPath, scene.audioBytes);
          await run(env().FFMPEG_PATH, [
            "-y",
            "-loop",
            "1",
            "-i",
            imgPath,
            "-i",
            audPath,
            "-c:v",
            "libx264",
            "-tune",
            "stillimage",
            "-c:a",
            "aac",
            "-shortest",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-vf",
            `scale=${input.width}:${input.height}:force_original_aspect_ratio=decrease,pad=${input.width}:${input.height}:(ow-iw)/2:(oh-ih)/2`,
            segPath,
          ]);
          segmentPaths.push(segPath);
        }

        await writeFile(
          listPath,
          segmentPaths.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"),
        );
        const outPath = path.join(root, "out.mp4");
        await run(env().FFMPEG_PATH, [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listPath,
          "-c",
          "copy",
          outPath,
        ]);
        const bytes = await readFile(outPath);
        // ISO BMFF / MP4 files typically start with ....ftyp
        if (bytes.byteLength < 12 || bytes.toString("ascii", 4, 8) !== "ftyp") {
          throw new Error("FFmpeg did not produce a valid MP4 container");
        }
        const probed = await probeDurationSec(env().FFMPEG_PATH, outPath);
        return {
          mimeType: "video/mp4",
          bytes,
          width: input.width,
          height: input.height,
          durationSec: probed ?? Math.max(1, input.scenes.length * 2),
          rendererKey: "ffmpeg",
        };
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  };
}
