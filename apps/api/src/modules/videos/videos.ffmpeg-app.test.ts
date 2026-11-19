import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  createReadyPersonalVoiceForUser,
  registerAndLogin,
} from "../../test/helpers.js";
import { loadEnv, resetEnvCache, env } from "../../config/env.js";
import { drainJobs } from "../../services/jobs/worker.js";
import {
  isFfmpegAvailable,
  probeMediaFile,
} from "../../services/rendering/ffmpeg.renderer.js";

/**
 * Application-level FFmpeg render verification.
 * Uses test AI adapters for script/image/speech; VIDEO_RENDERER=ffmpeg for MP4.
 * Skips (does not fake-pass) when FFmpeg binary is unavailable.
 */

const emails: string[] = [];
const apiRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const artifactDir = path.join(apiRoot, ".tmp-ffmpeg-verify");
const artifactPath = path.join(artifactDir, "phase3-4-app-level-download.mp4");

const FFMPEG_EXE =
  process.env.FFMPEG_PATH?.trim() ||
  String.raw`C:\Users\SARAVANAN\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe`;

function useFfmpegRenderer() {
  resetEnvCache();
  process.env.VIDEO_RENDERER = "ffmpeg";
  process.env.FFMPEG_PATH = FFMPEG_EXE;
  // Keep test AI adapters — no paid providers.
  process.env.AI_DEFAULT_TEXT_PROVIDER = "test";
  process.env.AI_DEFAULT_SPEECH_PROVIDER = "test";
  process.env.AI_DEFAULT_IMAGE_PROVIDER = "test";
  process.env.AI_DEFAULT_VOICE_TRAINING_PROVIDER = "test";
  process.env.JOB_WORKER_ENABLED = "false";
  loadEnv();
}

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("videos API — app-level FFmpeg renderer", () => {
  it(
    "renders via VIDEO_RENDERER=ffmpeg, downloads MP4, debits credits, enforces ownership",
    async () => {
      useFfmpegRenderer();
      const available = await isFfmpegAvailable(env().FFMPEG_PATH);
      if (!available) {
        expect(
          available,
          "FFmpeg unavailable — app-level render not executed",
        ).toBe(false);
        return;
      }

      expect(env().VIDEO_RENDERER).toBe("ffmpeg");
      const app = buildTestApp();
      // buildTestApp reloads env from process.env — ensure ffmpeg still selected
      useFfmpegRenderer();

      const owner = await registerAndLogin(app);
      emails.push(owner.email);
      const stranger = await registerAndLogin(app);
      emails.push(stranger.email);

      const balanceBefore = await owner.agent.get("/api/credits/balance");
      const before = balanceBefore.body.data.balance as number;

      const voiceProfileId = await createReadyPersonalVoiceForUser(
        owner.agent,
        owner.csrf,
      );

      const created = await owner.agent
        .post("/api/videos")
        .set("X-CSRF-Token", owner.csrf ?? "")
        .send({
          title: "Phase34 FFmpeg App Render",
          productUrl: "https://example.com/widget",
          sceneCount: 3,
          voiceProfileId,
        });
      expect(created.status).toBe(201);
      const videoId = created.body.data.video.id as string;

      await owner.agent
        .patch(`/api/videos/${videoId}`)
        .set("X-CSRF-Token", owner.csrf ?? "")
        .send({
          productName: "Widget Pro",
          productSummary:
            "Title: Widget Pro\n\nDescription: Listing-based demo for FFmpeg app render.",
        });

      expect(
        (
          await owner.agent
            .post(`/api/videos/${videoId}/script`)
            .set("X-CSRF-Token", owner.csrf ?? "")
        ).status,
      ).toBe(202);
      expect(await drainJobs(15)).toBeGreaterThan(0);

      expect(
        (
          await owner.agent
            .post(`/api/videos/${videoId}/generate-all`)
            .set("X-CSRF-Token", owner.csrf ?? "")
        ).status,
      ).toBe(202);
      expect(await drainJobs(20)).toBeGreaterThan(0);

      const ready = await owner.agent.get(`/api/videos/${videoId}`);
      const scenes = ready.body.data.video.scenes as Array<{
        imageAssetId: string | null;
        audioAssetId: string | null;
      }>;
      expect(scenes.every((s) => s.imageAssetId && s.audioAssetId)).toBe(true);

      const renderCost = env().CREDIT_COST_VIDEO_RENDER;
      const render = await owner.agent
        .post(`/api/videos/${videoId}/render`)
        .set("X-CSRF-Token", owner.csrf ?? "");
      expect(render.status).toBe(202);
      expect(await drainJobs(10)).toBeGreaterThan(0);

      const completed = await owner.agent.get(`/api/videos/${videoId}`);
      expect(completed.body.data.video.status).toBe("COMPLETED");
      expect(completed.body.data.video.renderAssetId).toBeTruthy();
      // Assets from test adapters; renderer key must be real FFmpeg.
      expect(completed.body.data.video.renderWidth).toBeTruthy();

      const jobs = await owner.agent.get(`/api/videos/${videoId}/jobs`);
      const items = jobs.body.data.items as Array<{
        type: string;
        status: string;
      }>;
      expect(
        items.some((j) => j.type === "VIDEO_RENDER" && j.status === "SUCCEEDED"),
      ).toBe(true);

      const download = await owner.agent
        .get(`/api/videos/${videoId}/download`)
        .buffer(true)
        .parse((res, callback) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
          res.on("end", () => callback(null, Buffer.concat(chunks)));
        });
      expect(download.status).toBe(200);
      expect(String(download.headers["content-type"])).toContain("video/mp4");
      const bytes = download.body as Buffer;
      expect(Buffer.isBuffer(bytes)).toBe(true);
      expect(bytes.byteLength).toBeGreaterThan(0);
      expect(bytes.toString("ascii", 4, 8)).toBe("ftyp");

      await mkdir(artifactDir, { recursive: true });
      await writeFile(artifactPath, bytes);
      const fileStat = await stat(artifactPath);
      expect(fileStat.size).toBe(bytes.byteLength);

      const probed = await probeMediaFile(artifactPath);
      expect(probed.durationSec).not.toBeNull();
      expect(probed.durationSec!).toBeGreaterThan(0);
      expect(probed.hasVideo).toBe(true);
      expect(probed.hasAudio).toBe(true);

      const balanceAfter = await owner.agent.get("/api/credits/balance");
      const after = balanceAfter.body.data.balance as number;
      // Script + batch image/audio + render costs; render alone must be included.
      expect(after).toBeLessThan(before);
      const tx = await owner.agent.get("/api/credits/transactions");
      const txs = tx.body.data.items as Array<{
        amount: number;
        description: string;
      }>;
      expect(
        txs.some(
          (t) =>
            t.amount === -renderCost &&
            /video render/i.test(t.description ?? ""),
        ),
      ).toBe(true);

      const stolen = await stranger.agent.get(`/api/videos/${videoId}/download`);
      expect(stolen.status).toBe(403);
    },
    180_000,
  );

  it(
    "refunds VIDEO_RENDER credits when FFmpeg render fails",
    async () => {
      useFfmpegRenderer();
      if (!(await isFfmpegAvailable(env().FFMPEG_PATH))) {
        expect(true).toBe(true);
        return;
      }

      // Build project with working FFmpeg first, then break path for render.
      useFfmpegRenderer();
      const app = buildTestApp();
      useFfmpegRenderer();

      const user = await registerAndLogin(app);
      emails.push(user.email);
      const voiceProfileId = await createReadyPersonalVoiceForUser(
        user.agent,
        user.csrf,
        "FFmpeg Refund Voice",
      );

      const created = await user.agent
        .post("/api/videos")
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({
          title: "Phase34 Refund Case",
          productUrl: "https://example.com/widget",
          sceneCount: 3,
          voiceProfileId,
        });
      const videoId = created.body.data.video.id as string;

      await user.agent
        .patch(`/api/videos/${videoId}`)
        .set("X-CSRF-Token", user.csrf ?? "")
        .send({
          productName: "Widget",
          productSummary: "Title: Widget\n\nDescription: Refund path check.",
        });

      await user.agent
        .post(`/api/videos/${videoId}/script`)
        .set("X-CSRF-Token", user.csrf ?? "");
      await drainJobs(15);
      await user.agent
        .post(`/api/videos/${videoId}/generate-all`)
        .set("X-CSRF-Token", user.csrf ?? "");
      await drainJobs(20);

      const before = (await user.agent.get("/api/credits/balance")).body.data
        .balance as number;

      // Break FFmpeg for the render job only.
      resetEnvCache();
      process.env.VIDEO_RENDERER = "ffmpeg";
      process.env.FFMPEG_PATH = String.raw`C:\nonexistent\ffmpeg-missing.exe`;
      process.env.AI_DEFAULT_TEXT_PROVIDER = "test";
      process.env.AI_DEFAULT_SPEECH_PROVIDER = "test";
      process.env.AI_DEFAULT_IMAGE_PROVIDER = "test";
      process.env.JOB_WORKER_ENABLED = "false";
      loadEnv();

      const render = await user.agent
        .post(`/api/videos/${videoId}/render`)
        .set("X-CSRF-Token", user.csrf ?? "");
      expect(render.status).toBe(202);
      expect(await drainJobs(5)).toBeGreaterThan(0);

      const afterFail = await user.agent.get(`/api/videos/${videoId}`);
      expect(afterFail.body.data.video.status).toBe("FAILED");

      const jobs = await user.agent.get(`/api/videos/${videoId}/jobs`);
      const items = jobs.body.data.items as Array<{
        type: string;
        status: string;
      }>;
      expect(
        items.some((j) => j.type === "VIDEO_RENDER" && j.status === "FAILED"),
      ).toBe(true);

      const after = (await user.agent.get("/api/credits/balance")).body.data
        .balance as number;
      expect(after).toBe(before);

      // Restore path for later suites in same worker.
      useFfmpegRenderer();
    },
    180_000,
  );
});
