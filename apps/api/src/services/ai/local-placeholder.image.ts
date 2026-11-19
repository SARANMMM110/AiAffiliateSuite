import { deflateSync } from "node:zlib";
import type { ImageGenerationRequest, ImageGenerationResult } from "./types.js";

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

/**
 * Build a simple landscape PNG cover for local/dev fallback when live image
 * providers are rate-limited. No external deps.
 */
export function buildLocalPlaceholderPng(
  width = 1280,
  height = 720,
  title = "Bonus cover",
): Buffer {
  const w = Math.max(64, Math.min(width, 1920));
  const h = Math.max(64, Math.min(height, 1080));
  const raw = Buffer.alloc((w * 3 + 1) * h);

  for (let y = 0; y < h; y += 1) {
    const row = y * (w * 3 + 1);
    raw[row] = 0; // filter none
    const t = y / Math.max(h - 1, 1);
    const r0 = Math.round(20 + t * 40);
    const g0 = Math.round(90 + t * 50);
    const b0 = Math.round(140 + t * 70);
    for (let x = 0; x < w; x += 1) {
      const i = row + 1 + x * 3;
      const edge = x / Math.max(w - 1, 1);
      raw[i] = Math.min(255, r0 + Math.round(edge * 30));
      raw[i + 1] = Math.min(255, g0 + Math.round((1 - edge) * 20));
      raw[i + 2] = Math.min(255, b0);
    }
  }

  // Soft light band for “title area”
  const bandY0 = Math.floor(h * 0.38);
  const bandY1 = Math.floor(h * 0.62);
  for (let y = bandY0; y < bandY1; y += 1) {
    const row = y * (w * 3 + 1);
    for (let x = Math.floor(w * 0.08); x < Math.floor(w * 0.92); x += 1) {
      const i = row + 1 + x * 3;
      raw[i] = Math.min(255, (raw[i] ?? 0) + 55);
      raw[i + 1] = Math.min(255, (raw[i + 1] ?? 0) + 55);
      raw[i + 2] = Math.min(255, (raw[i + 2] ?? 0) + 55);
    }
  }

  void title; // reserved for future text rasterization

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export async function generateLocalPlaceholderImage(
  request: ImageGenerationRequest,
): Promise<ImageGenerationResult> {
  const width = request.width && request.width > 0 ? request.width : 1280;
  const height = request.height && request.height > 0 ? request.height : 720;
  const title = request.prompt.trim().slice(0, 80) || "Bonus cover";
  const bytes = buildLocalPlaceholderPng(width, height, title);
  return {
    storageKeyHint: "local-placeholder.png",
    mimeType: "image/png",
    bytes,
    placeholder: true,
    usage: {
      estimatedCredits: 0,
      providerRequestId: "local-placeholder",
    },
  };
}
