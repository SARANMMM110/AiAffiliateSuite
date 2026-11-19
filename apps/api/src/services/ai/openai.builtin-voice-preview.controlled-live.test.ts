import {
  OPENAI_BUILTIN_VOICE_SOURCE,
  voicesForModel,
  type OpenAIBuiltinSpeechVoice,
} from "@aas/shared";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv, resetEnvCache } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import {
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { drainJobs } from "../jobs/worker.js";
import { extensionForMime } from "../rendering/media-extensions.js";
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

/**
 * Phase 5.3 — controlled LIVE application-level OpenAI built-in voice preview
 * (exactly one OpenAI Speech API request).
 *
 * Requires RUN_LIVE_AI_TESTS=1. Exercises:
 * POST /api/voices/built-in → POST /api/voices/:id/preview → VOICE_PREVIEW job
 * → processVoicePreviewJob → OpenAI Speech with selected providerVoiceId.
 *
 * Does NOT train/clone, generate scene audio/images, render video, retry, or
 * loop voices. Temporarily selects OpenAI speech inside the test only —
 * does not change persistent .env defaults (AI_DEFAULT_SPEECH_PROVIDER=test).
 *
 * Do not execute without explicit paid-call approval.
 */

const runLive = isControlledLiveEnabled();
const hasKey = hasOpenAIKey();
const emails: string[] = [];

/** Prefer a non-default allowlisted voice (plan example: coral). */
function selectNonDefaultBuiltinVoice(
  model: string,
  defaultVoice: string,
): OpenAIBuiltinSpeechVoice {
  const allowed = voicesForModel(model);
  const normalizedDefault = defaultVoice.trim().toLowerCase();
  const preferred = ["coral", "nova", "echo", "ash", "shimmer"] as const;
  for (const candidate of preferred) {
    if (
      allowed.includes(candidate) &&
      candidate !== normalizedDefault
    ) {
      return candidate;
    }
  }
  const other = allowed.find((v) => v !== normalizedDefault);
  return (other ?? allowed[0] ?? "alloy") as OpenAIBuiltinSpeechVoice;
}

afterEach(async () => {
  restoreNonLiveTestDefaults();
  for (const email of emails.splice(0)) {
    await cleanupUserByEmail(email);
  }
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE built-in voice preview (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasKey)(
      "creates one built-in profile and one preview MP3 via app job path, debits once",
      async () => {
        const key = process.env.OPENAI_API_KEY!.trim();
        const model = process.env.OPENAI_TTS_MODEL?.trim() || "tts-1";
        const defaultVoice =
          process.env.OPENAI_TTS_VOICE?.trim() || "alloy";
        const selectedVoice = selectNonDefaultBuiltinVoice(
          model,
          defaultVoice,
        );
        expect(selectedVoice).not.toBe(defaultVoice.trim().toLowerCase());

        // Shared env load, then override speech → openai for this process only.
        activateLiveOpenAITextEnv();
        process.env.AI_DEFAULT_SPEECH_PROVIDER = "openai";
        process.env.OPENAI_TTS_MODEL = model;
        process.env.OPENAI_TTS_VOICE = defaultVoice;
        resetEnvCache();
        loadEnv({
          ...process.env,
          AI_DEFAULT_TEXT_PROVIDER: "openai",
          AI_DEFAULT_SPEECH_PROVIDER: "openai",
          AI_DEFAULT_IMAGE_PROVIDER: "test",
          AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
          VIDEO_RENDERER: process.env.VIDEO_RENDERER ?? "ffmpeg",
          OPENAI_API_KEY: key,
          OPENAI_TTS_MODEL: model,
          OPENAI_TTS_VOICE: defaultVoice,
          JOB_WORKER_ENABLED: "false",
        });

        setAIRegistryForTests(null);
        const base = createAIRegistry();
        expect(base.speech.key).toBe("openai");
        expect(base.image.key).toBe("test");
        expect(base.voiceTraining.key).toBe("test");

        let speechCalls = 0;
        let seenVoiceId: string | undefined;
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
              seenVoiceId = request.voiceId;
              return base.speech.generateSpeech(request);
            },
          },
          image: {
            ...base.image,
            async generateImage() {
              throw new Error(
                "Image generation must not run in this live test",
              );
            },
          },
          voiceTraining: {
            ...base.voiceTraining,
            async trainVoice() {
              throw new Error(
                "Voice training must not run in this live test",
              );
            },
          },
        });

        const app = createApp();
        const user = await registerAndLogin(app, {
          email: `phase53_builtin_preview_${Date.now()}@example.com`,
        });
        emails.push(user.email);
        const owner = await prisma.user.findUniqueOrThrow({
          where: { email: user.email },
        });

        const before = await user.agent.get("/api/credits/balance");
        const beforeBalance = before.body.data.balance as number;
        expect(beforeBalance).toBeGreaterThanOrEqual(1);

        const created = await user.agent
          .post("/api/voices/built-in")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            builtInVoiceId: selectedVoice,
            name: `Phase 5.3 ${selectedVoice}`,
            aiGeneratedAcknowledged: true,
          });
        expect(created.status).toBe(201);
        assertNoSecretLeak(created.body, key);

        const voice = created.body.data.voice;
        expect(voice.status).toBe("READY");
        expect(voice.providerKey).toBe("openai");
        expect(voice.providerVoiceId).toBe(selectedVoice);
        expect(voice.source).toBe(OPENAI_BUILTIN_VOICE_SOURCE);

        const voiceRow = await prisma.voiceProfile.findUniqueOrThrow({
          where: { id: voice.id },
        });
        expect(voiceRow.userId).toBe(owner.id);
        expect(voiceRow.sampleAssetId).toBeNull();
        expect(voiceRow.providerVoiceId).toBe(selectedVoice);

        const trainingBefore = await prisma.voiceTrainingJob.count({
          where: { voiceProfileId: voice.id },
        });
        expect(trainingBefore).toBe(0);

        // Create is free — no speech call yet.
        expect(speechCalls).toBe(0);

        const preview = await user.agent
          .post(`/api/voices/${voice.id}/preview`)
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            text: "NovaDesk helps teams organize daily work with a clear built-in voice.",
          });
        expect(preview.status).toBe(202);
        assertNoSecretLeak(preview.body, key);
        const jobId = preview.body.data.jobId as string;
        expect(jobId).toBeTruthy();

        await drainJobs(20);

        await expect
          .poll(
            async () => {
              const job = await prisma.backgroundJob.findFirst({
                where: {
                  id: jobId,
                  type: "VOICE_PREVIEW",
                  resourceId: voice.id,
                },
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
        expect(seenVoiceId).toBe(selectedVoice);

        const detail = await user.agent.get(`/api/voices/${voice.id}`);
        expect(detail.status).toBe(200);
        assertNoSecretLeak(detail.body, key);
        expect(detail.body.data.voice.previewUrl).toBeTruthy();
        expect(detail.body.data.trainingJobs).toEqual([]);

        const refreshed = await prisma.voiceProfile.findUniqueOrThrow({
          where: { id: voice.id },
        });
        expect(refreshed.previewAssetId).toBeTruthy();

        const asset = await prisma.generatedAsset.findUniqueOrThrow({
          where: { id: refreshed.previewAssetId! },
        });
        expect(asset.userId).toBe(owner.id);
        expect(asset.kind).toBe("AUDIO");
        expect(asset.mimeType).toBe("audio/mpeg");
        expect(extensionForMime(asset.mimeType, "audio")).toBe("mp3");
        expect(asset.storageKey.endsWith(".mp3")).toBe(true);
        expect(asset.byteSize).toBeGreaterThan(100);
        expect(asset.providerKey).toBe("openai");
        expect(
          (asset.metadata as { purpose?: string } | null)?.purpose,
        ).toBe("voice_preview");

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
        const previewDebits = items.filter(
          (t) =>
            t.type === "AI_GENERATION" &&
            t.amount === -1 &&
            /voice preview/i.test(t.description),
        );
        expect(previewDebits.length).toBe(1);
        expect(items.some((t) => t.type === "REFUND")).toBe(false);
        expect(
          items.some((t) => /voice training/i.test(t.description)),
        ).toBe(false);

        const trainingAfter = await prisma.voiceTrainingJob.count({
          where: { voiceProfileId: voice.id },
        });
        expect(trainingAfter).toBe(0);
        expect(refreshed.sampleAssetId).toBeNull();

        const forbiddenJobTypes = await prisma.backgroundJob.count({
          where: {
            userId: owner.id,
            type: {
              in: [
                "SCENE_AUDIO",
                "SCENE_IMAGE",
                "VIDEO_RENDER",
                "BATCH_SCENE_ASSETS",
                "VOICE_TRAINING",
              ],
            },
          },
        });
        expect(forbiddenJobTypes).toBe(0);

        const voicePreviewJobs = await prisma.backgroundJob.count({
          where: {
            userId: owner.id,
            type: "VOICE_PREVIEW",
          },
        });
        expect(voicePreviewJobs).toBe(1);
      },
      180_000,
    );
  },
);
