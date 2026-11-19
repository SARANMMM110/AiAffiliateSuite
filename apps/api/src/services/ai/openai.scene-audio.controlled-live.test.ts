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
import {
  createAIRegistry,
  setAIRegistryForTests,
} from "./registry.js";
import { loadEnv, resetEnvCache } from "../../config/env.js";

/**
 * Phase 4.3 — controlled LIVE application-level scene audio (one OpenAI Speech call).
 *
 * Requires RUN_LIVE_AI_TESTS=1. Exercises:
 * POST /api/videos/:id/scenes/:sceneId/generate-audio → job → processSceneAudio.
 *
 * Does NOT render video, generate images, call ElevenLabs/fal/Gemini, or retry.
 * Temporarily selects OpenAI speech inside the test only — does not change .env defaults.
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
  "CONTROLLED LIVE scene audio (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasKey)(
      "generates one scene MP3 via app job path, persists duration, debits once",
      async () => {
        const key = process.env.OPENAI_API_KEY!.trim();

        // Reuse text-env activator for shared env load, then override speech → openai.
        activateLiveOpenAITextEnv();
        process.env.AI_DEFAULT_SPEECH_PROVIDER = "openai";
        process.env.OPENAI_TTS_MODEL =
          process.env.OPENAI_TTS_MODEL?.trim() || "tts-1";
        process.env.OPENAI_TTS_VOICE =
          process.env.OPENAI_TTS_VOICE?.trim() || "alloy";
        resetEnvCache();
        loadEnv({
          ...process.env,
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          AI_DEFAULT_SPEECH_PROVIDER: "openai",
          AI_DEFAULT_IMAGE_PROVIDER: "test",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
          OPENAI_API_KEY: key,
          OPENAI_TTS_MODEL: process.env.OPENAI_TTS_MODEL,
          OPENAI_TTS_VOICE: process.env.OPENAI_TTS_VOICE,
          JOB_WORKER_ENABLED: "false",
        });

        setAIRegistryForTests(null);
        const base = createAIRegistry();
        expect(base.speech.key).toBe("openai");
        expect(base.image.key).toBe("test");

        let speechCalls = 0;
        setAIRegistryForTests({
          ...base,
          speech: {
            ...base.speech,
            async generateSpeech(request) {
              speechCalls += 1;
              if (speechCalls > 1) {
                throw new Error(
                  "Refusing more than one live speech generation call",
                );
              }
              return base.speech.generateSpeech(request);
            },
          },
          image: {
            ...base.image,
            async generateImage() {
              throw new Error("Image generation must not run in this live test");
            },
          },
        });

        const app = createApp();
        const user = await registerAndLogin(app, {
          email: `phase43_scene_audio_${Date.now()}@example.com`,
        });
        emails.push(user.email);
        const owner = await prisma.user.findUniqueOrThrow({
          where: { email: user.email },
        });

        const created = await user.agent
          .post("/api/videos")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            title: "Phase 4.3 scene audio live",
            productUrl: "https://example.com/novadesk",
            sceneCount: 3,
          });
        expect(created.status).toBe(201);
        const videoId = created.body.data.video.id as string;
        const listed = await user.agent.get(`/api/videos/${videoId}`);
        expect(listed.status).toBe(200);
        const sceneId = listed.body.data.video.scenes[0].id as string;

        await user.agent
          .patch(`/api/videos/${videoId}/scenes/${sceneId}`)
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            narrationText: "NovaDesk helps teams organize daily work.",
          });

        const before = await user.agent.get("/api/credits/balance");
        const beforeBalance = before.body.data.balance as number;
        expect(beforeBalance).toBeGreaterThanOrEqual(1);

        const enqueued = await user.agent
          .post(`/api/videos/${videoId}/scenes/${sceneId}/generate-audio`)
          .set("X-CSRF-Token", user.csrf ?? "");
        expect(enqueued.status).toBe(202);
        assertNoSecretLeak(enqueued.body, key);

        await drainJobs(20);

        await expect
          .poll(
            async () => {
              const job = await prisma.backgroundJob.findFirst({
                where: { type: "SCENE_AUDIO", resourceId: sceneId },
                orderBy: { createdAt: "desc" },
              });
              if (!job) return "pending";
              if (job.status === "SUCCEEDED" || job.status === "FAILED") {
                return job.status;
              }
              return "pending";
            },
            { timeout: 90_000 },
          )
          .toBe("SUCCEEDED");

        expect(speechCalls).toBe(1);

        const detail = await user.agent.get(`/api/videos/${videoId}`);
        assertNoSecretLeak(detail.body, key);
        const scene = detail.body.data.video.scenes.find(
          (s: { id: string }) => s.id === sceneId,
        );
        expect(scene.audioAssetId).toBeTruthy();
        expect(scene.durationSec).toBeGreaterThan(0.2);
        expect(scene.durationSec).not.toBe(2);

        const asset = await prisma.generatedAsset.findUniqueOrThrow({
          where: { id: scene.audioAssetId },
        });
        expect(asset.userId).toBe(owner.id);
        expect(asset.mimeType).toBe("audio/mpeg");
        expect(extensionForMime(asset.mimeType, "audio")).toBe("mp3");
        expect(asset.storageKey.endsWith(".mp3")).toBe(true);
        expect(asset.byteSize).toBeGreaterThan(100);
        expect(asset.providerKey).toBe("openai");

        const media = await user.agent.get(`/api/uploads/${asset.id}`);
        expect(media.status).toBe(200);
        expect(String(media.headers["content-type"] ?? "")).toMatch(/audio/);

        const after = await user.agent.get("/api/credits/balance");
        expect(after.body.data.balance).toBe(beforeBalance - 1);

        const tx = await user.agent.get("/api/credits/transactions");
        const items = tx.body.data.items as Array<{
          type: string;
          amount: number;
          description: string;
        }>;
        const audioDebits = items.filter(
          (t) =>
            t.type === "AI_GENERATION" &&
            t.amount === -1 &&
            /scene audio/i.test(t.description),
        );
        expect(audioDebits.length).toBe(1);
        expect(items.some((t) => t.type === "REFUND")).toBe(false);

        // Other scenes must remain without audio (exactly one speech call).
        const otherScenes = detail.body.data.video.scenes.filter(
          (s: { id: string }) => s.id !== sceneId,
        );
        expect(
          otherScenes.every(
            (s: { audioAssetId?: string | null }) => !s.audioAssetId,
          ),
        ).toBe(true);
      },
      180_000,
    );
  },
);
