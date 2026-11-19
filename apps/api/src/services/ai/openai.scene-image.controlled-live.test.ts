import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { prisma } from "../../database/prisma.js";
import { drainJobs } from "../jobs/worker.js";
import { extensionForMime } from "../rendering/media-extensions.js";
import {
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import {
  activateLiveOpenAITextEnv,
  assertNoSecretLeak,
  hasOpenAIKey,
  isControlledLiveEnabled,
  restoreNonLiveTestDefaults,
} from "./controlled-live.helpers.js";
import { detectImageMimeType } from "./openai.image.provider.js";
import {
  createAIRegistry,
  setAIRegistryForTests,
} from "./registry.js";
import { loadEnv, resetEnvCache } from "../../config/env.js";

/**
 * Phase 4.8 — controlled LIVE application-level scene image (one OpenAI Images call).
 *
 * Requires RUN_LIVE_AI_TESTS=1. Exercises:
 * POST /api/videos/:id/scenes/:sceneId/generate-image → job → processSceneImage.
 *
 * Does NOT render video, generate speech, call ElevenLabs/fal/Gemini, or retry.
 * Temporarily selects OpenAI image inside the test only — does not change .env defaults.
 *
 * Do not execute without explicit paid-call approval.
 */

const runLive = isControlledLiveEnabled();
const hasKey = hasOpenAIKey();
const emails: string[] = [];

afterEach(async () => {
  restoreNonLiveTestDefaults();
  for (const email of emails.splice(0)) {
    await cleanupUserByEmail(email);
  }
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE scene image (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasKey)(
      "generates one scene image via app job path, stores asset, debits once",
      async () => {
        const key = process.env.OPENAI_API_KEY!.trim();
        const model =
          process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-2.5-flare";

        // Reuse text-env activator for shared env load, then override image → openai.
        activateLiveOpenAITextEnv();
        process.env.AI_DEFAULT_IMAGE_PROVIDER = "openai";
        process.env.OPENAI_IMAGE_MODEL = model;
        resetEnvCache();
        loadEnv({
          ...process.env,
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          AI_DEFAULT_SPEECH_PROVIDER: "test",
          AI_DEFAULT_IMAGE_PROVIDER: "openai",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
          OPENAI_API_KEY: key,
          OPENAI_IMAGE_MODEL: model,
          JOB_WORKER_ENABLED: "false",
        });

        setAIRegistryForTests(null);
        const base = createAIRegistry();
        expect(base.image.key).toBe("openai");
        expect(base.speech.key).toBe("test");

        let imageCalls = 0;
        setAIRegistryForTests({
          ...base,
          image: {
            ...base.image,
            async generateImage(request) {
              imageCalls += 1;
              if (imageCalls > 1) {
                throw new Error(
                  "Refusing more than one live image generation call",
                );
              }
              return base.image.generateImage(request);
            },
          },
          speech: {
            ...base.speech,
            async generateSpeech() {
              throw new Error(
                "Speech generation must not run in this live test",
              );
            },
          },
        });

        const app = createApp();
        const user = await registerAndLogin(app, {
          email: `phase48_scene_image_${Date.now()}@example.com`,
        });
        emails.push(user.email);
        const owner = await prisma.user.findUniqueOrThrow({
          where: { email: user.email },
        });

        const created = await user.agent
          .post("/api/videos")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            title: "Phase 4.8 scene image live",
            productUrl: "https://example.com/novadesk",
            sceneCount: 3,
          });
        expect(created.status).toBe(201);
        const videoId = created.body.data.video.id as string;

        const ownedVideo = await prisma.videoProject.findFirstOrThrow({
          where: { id: videoId, userId: owner.id },
        });
        expect(ownedVideo.userId).toBe(owner.id);

        const listed = await user.agent.get(`/api/videos/${videoId}`);
        expect(listed.status).toBe(200);
        const scenes = listed.body.data.video.scenes as Array<{ id: string }>;
        expect(scenes.length).toBe(3);
        const sceneId = scenes[0]!.id;

        await user.agent
          .patch(`/api/videos/${videoId}/scenes/${sceneId}`)
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            imagePrompt:
              "Simple flat product icon on a plain white background",
          });

        const before = await user.agent.get("/api/credits/balance");
        const beforeBalance = before.body.data.balance as number;
        expect(beforeBalance).toBeGreaterThanOrEqual(2);

        const enqueued = await user.agent
          .post(`/api/videos/${videoId}/scenes/${sceneId}/generate-image`)
          .set("X-CSRF-Token", user.csrf ?? "");
        expect(enqueued.status).toBe(202);
        expect(enqueued.body.data.jobId).toBeTruthy();
        assertNoSecretLeak(enqueued.body, key);

        // Exactly one SCENE_IMAGE job for this scene; no batch / render / audio.
        const imageJobs = await prisma.backgroundJob.findMany({
          where: {
            type: "SCENE_IMAGE",
            resourceId: sceneId,
            userId: owner.id,
          },
        });
        expect(imageJobs.length).toBe(1);

        const forbiddenJobs = await prisma.backgroundJob.findMany({
          where: {
            userId: owner.id,
            type: { in: ["SCENE_AUDIO", "VIDEO_RENDER", "BATCH_SCENE_ASSETS"] },
          },
        });
        expect(forbiddenJobs.length).toBe(0);

        await drainJobs(20);

        await expect
          .poll(
            async () => {
              const job = await prisma.backgroundJob.findFirst({
                where: { type: "SCENE_IMAGE", resourceId: sceneId },
                orderBy: { createdAt: "desc" },
              });
              if (!job) return "pending";
              if (job.status === "SUCCEEDED" || job.status === "FAILED") {
                return job.status;
              }
              return "pending";
            },
            { timeout: 180_000 },
          )
          .toBe("SUCCEEDED");

        expect(imageCalls).toBe(1);

        const detail = await user.agent.get(`/api/videos/${videoId}`);
        assertNoSecretLeak(detail.body, key);
        const scene = detail.body.data.video.scenes.find(
          (s: { id: string }) => s.id === sceneId,
        );
        expect(scene.imageAssetId).toBeTruthy();

        const asset = await prisma.generatedAsset.findUniqueOrThrow({
          where: { id: scene.imageAssetId },
        });
        expect(asset.userId).toBe(owner.id);
        expect(asset.kind).toBe("IMAGE");
        expect(asset.status).toBe("READY");
        expect(asset.mimeType).toMatch(/^image\/(png|jpeg|webp)$/);
        expect(extensionForMime(asset.mimeType, "image")).toMatch(
          /^(png|jpg|webp)$/,
        );
        expect(asset.storageKey).toContain(
          `users/${owner.id}/videos/${videoId}/scenes/${sceneId}-image.`,
        );
        expect(asset.byteSize).toBeGreaterThan(100);
        expect(asset.providerKey).toBe("openai");

        const media = await user.agent.get(`/api/uploads/${asset.id}`);
        expect(media.status).toBe(200);
        expect(String(media.headers["content-type"] ?? "")).toMatch(/^image\//);
        // Validate stored bytes via MIME detection when the response body is a Buffer.
        if (Buffer.isBuffer(media.body) && media.body.byteLength > 32) {
          expect(detectImageMimeType(media.body)).toBe(asset.mimeType);
        }

        const after = await user.agent.get("/api/credits/balance");
        expect(after.body.data.balance).toBe(beforeBalance - 2);

        const tx = await user.agent.get("/api/credits/transactions");
        const items = tx.body.data.items as Array<{
          type: string;
          amount: number;
          description: string;
        }>;
        const imageDebits = items.filter(
          (t) =>
            t.type === "AI_GENERATION" &&
            t.amount === -2 &&
            /scene image/i.test(t.description),
        );
        expect(imageDebits.length).toBe(1);
        expect(items.some((t) => t.type === "REFUND")).toBe(false);

        // Other scenes must remain without images (exactly one Images API call).
        const otherScenes = detail.body.data.video.scenes.filter(
          (s: { id: string }) => s.id !== sceneId,
        );
        expect(
          otherScenes.every(
            (s: { imageAssetId?: string | null }) => !s.imageAssetId,
          ),
        ).toBe(true);

        // No speech assets created.
        expect(
          detail.body.data.video.scenes.every(
            (s: { audioAssetId?: string | null }) => !s.audioAssetId,
          ),
        ).toBe(true);
      },
      240_000,
    );
  },
);
