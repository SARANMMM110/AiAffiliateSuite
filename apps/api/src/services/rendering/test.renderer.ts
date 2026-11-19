import type { VideoRenderer } from "./types.js";

/**
 * Deterministic non-network renderer for tests/dev without FFmpeg.
 * Writes a tiny pseudo-MP4 container marker — not a production media file.
 * Callers must not claim this is a live FFmpeg/Creatomate render.
 */
export const testVideoRenderer: VideoRenderer = {
  key: "test",
  isConfigured: () => true,
  async render(input) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Test video renderer cannot run in production. Set VIDEO_RENDERER=ffmpeg|creatomate.",
      );
    }
    const durationSec = Math.max(1, input.scenes.length * 1.2);
    const payload = Buffer.from(
      `AAS_TEST_MP4;scenes=${input.scenes.length};w=${input.width};h=${input.height};d=${durationSec}`,
      "utf8",
    );
    return {
      mimeType: "video/mp4",
      bytes: payload,
      width: input.width,
      height: input.height,
      durationSec,
      rendererKey: "test",
    };
  },
};
