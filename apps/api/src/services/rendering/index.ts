import { env } from "../../config/env.js";
import { VIDEO_RENDERER_NOT_CONFIGURED } from "../ai/provider-messages.js";
import { createCreatomateRenderer } from "./creatomate.renderer.js";
import { createFfmpegRenderer } from "./ffmpeg.renderer.js";
import { testVideoRenderer } from "./test.renderer.js";
import type { VideoRenderer } from "./types.js";

export type { VideoRenderer, RenderVideoInput, RenderVideoResult } from "./types.js";

const stubRenderer: VideoRenderer = {
  key: "stub",
  isConfigured: () => false,
  async render() {
    throw new Error(VIDEO_RENDERER_NOT_CONFIGURED);
  },
};

function allowTestRenderer() {
  return env().NODE_ENV !== "production";
}

export function createVideoRenderer(): VideoRenderer {
  const mode = env().VIDEO_RENDERER;
  if (mode === "test") {
    return allowTestRenderer() ? testVideoRenderer : stubRenderer;
  }
  if (mode === "ffmpeg") return createFfmpegRenderer();
  if (mode === "creatomate") return createCreatomateRenderer();
  return stubRenderer;
}
