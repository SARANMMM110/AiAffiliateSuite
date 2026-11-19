import { afterAll, afterEach, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { prisma } from "../../database/prisma.js";
import { drainJobs } from "../../services/jobs/worker.js";
import {
  createAIRegistry,
  setAIRegistryForTests,
} from "../../services/ai/registry.js";

const emails: string[] = [];

afterEach(() => {
  setAIRegistryForTests(null);
});

afterAll(async () => {
  setAIRegistryForTests(null);
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("scene audio — personal voice requirement", () => {
  const app = buildTestApp();

  it("rejects built-in OpenAI voices when creating a video project", async () => {
    const user = await registerAndLogin(app, {
      email: `scene_builtin_${Date.now()}@example.com`,
    });
    emails.push(user.email);

    const builtIn = await user.agent
      .post("/api/voices/built-in")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        builtInVoiceId: "shimmer",
        name: "Shimmer scene voice",
        aiGeneratedAcknowledged: true,
      });
    expect(builtIn.status).toBe(201);
    const voiceProfileId = builtIn.body.data.voice.id as string;

    const created = await user.agent
      .post("/api/videos")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        title: "Built-in voice narration",
        productUrl: "https://example.com/novadesk",
        sceneCount: 3,
        voiceProfileId,
      });
    expect(created.status).toBe(400);
    expect(created.body.error.message).toMatch(/personal custom voice|Built-in/i);
  });

  it("fails scene audio with actionable error for legacy ElevenLabs voice ids under openai speech", async () => {
    const user = await registerAndLogin(app, {
      email: `scene_legacy_${Date.now()}@example.com`,
    });
    emails.push(user.email);
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    const legacy = await prisma.voiceProfile.create({
      data: {
        userId: owner.id,
        name: "Legacy EL",
        status: "READY",
        providerKey: "elevenlabs",
        providerVoiceId: "el_not_an_openai_voice",
        consentAcceptedAt: new Date(),
        consentStatement: "Legacy trained voice consent statement here.",
      },
    });

    const created = await user.agent
      .post("/api/videos")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        title: "Legacy voice should fail",
        productUrl: "https://example.com/widget",
        sceneCount: 3,
        voiceProfileId: legacy.id,
      });
    expect(created.status).toBe(201);
    const videoId = created.body.data.video.id as string;
    const listed = await user.agent.get(`/api/videos/${videoId}`);
    const sceneId = listed.body.data.video.scenes[0].id as string;

    await user.agent
      .patch(`/api/videos/${videoId}/scenes/${sceneId}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ narrationText: "Legacy voice narration should not reach OpenAI." });

    let speechCalls = 0;
    setAIRegistryForTests(
      createAIRegistry({
        speech: {
          key: "openai",
          displayName: "OpenAI Speech mock",
          capabilities: ["SPEECH"],
          isConfigured: () => true,
          async generateSpeech() {
            speechCalls += 1;
            throw new Error("must not be called");
          },
        },
      }),
    );

    const enqueued = await user.agent
      .post(`/api/videos/${videoId}/scenes/${sceneId}/generate-audio`)
      .set("X-CSRF-Token", user.csrf ?? "");
    expect(enqueued.status).toBe(202);

    await drainJobs(10);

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
        { timeout: 20_000 },
      )
      .toBe("FAILED");

    expect(speechCalls).toBe(0);
  });
});
