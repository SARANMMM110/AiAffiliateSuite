import { afterAll, afterEach, describe, expect, it } from "vitest";
import { OPENAI_BUILTIN_VOICE_SOURCE } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { drainJobs } from "../../services/jobs/worker.js";
import {
  createAIRegistry,
  setAIRegistryForTests,
} from "../../services/ai/registry.js";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { loadEnv, resetEnvCache } from "../../config/env.js";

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

describe("voices API — OpenAI built-in profiles", () => {
  const app = buildTestApp();

  it("creates a READY built-in profile without sample, training, or training credits", async () => {
    const user = await registerAndLogin(app, {
      email: `builtin_voice_${Date.now()}@example.com`,
    });
    emails.push(user.email);
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    const before = await user.agent.get("/api/credits/balance");
    const beforeBalance = before.body.data.balance as number;

    const created = await user.agent
      .post("/api/voices/built-in")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        builtInVoiceId: "coral",
        aiGeneratedAcknowledged: true,
      });
    expect(created.status).toBe(201);
    const voice = created.body.data.voice;
    expect(voice.status).toBe("READY");
    expect(voice.providerKey).toBe("openai");
    expect(voice.providerVoiceId).toBe("coral");
    expect(voice.source).toBe(OPENAI_BUILTIN_VOICE_SOURCE);
    expect(voice.name).toMatch(/coral/i);

    const row = await prisma.voiceProfile.findUniqueOrThrow({
      where: { id: voice.id },
    });
    expect(row.userId).toBe(owner.id);
    expect(row.sampleAssetId).toBeNull();
    expect(row.status).toBe("READY");
    expect(row.providerVoiceId).toBe("coral");

    const jobs = await prisma.voiceTrainingJob.findMany({
      where: { voiceProfileId: voice.id },
    });
    expect(jobs).toHaveLength(0);

    const after = await user.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(beforeBalance);

    const tx = await user.agent.get("/api/credits/transactions");
    const items = tx.body.data.items as Array<{ description: string }>;
    expect(
      items.some((t) => /voice training/i.test(t.description)),
    ).toBe(false);

    const listed = await user.agent.get("/api/voices");
    expect(
      listed.body.data.items.some(
        (v: { id: string; source?: string }) =>
          v.id === voice.id && v.source === OPENAI_BUILTIN_VOICE_SOURCE,
      ),
    ).toBe(true);

    const other = await registerAndLogin(app);
    emails.push(other.email);
    const denied = await other.agent.get(`/api/voices/${voice.id}`);
    expect(denied.status).toBe(403);
  });

  it("rejects unsupported built-in voice for tts-1 (marin)", async () => {
    resetEnvCache();
    loadEnv({
      ...process.env,
      OPENAI_TTS_MODEL: "tts-1",
    });
    const user = await registerAndLogin(app, {
      email: `builtin_reject_${Date.now()}@example.com`,
    });
    emails.push(user.email);

    const res = await user.agent
      .post("/api/voices/built-in")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        builtInVoiceId: "marin",
        aiGeneratedAcknowledged: true,
      });
    expect(res.status).toBe(400);
    expect(String(res.body.error?.message ?? res.body.message ?? "")).toMatch(
      /marin|supported/i,
    );
  });

  it("rejects built-in create without AI acknowledgment", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);
    const res = await user.agent
      .post("/api/voices/built-in")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        builtInVoiceId: "alloy",
        aiGeneratedAcknowledged: false,
      });
    expect(res.status).toBe(400);
  });

  it("preview passes selected providerVoiceId to the speech provider", async () => {
    const user = await registerAndLogin(app, {
      email: `builtin_preview_${Date.now()}@example.com`,
    });
    emails.push(user.email);

    const created = await user.agent
      .post("/api/voices/built-in")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        builtInVoiceId: "nova",
        name: "Nova builtin",
        aiGeneratedAcknowledged: true,
      });
    expect(created.status).toBe(201);
    const voiceId = created.body.data.voice.id as string;

    let seenVoiceId: string | undefined;
    setAIRegistryForTests(
      createAIRegistry({
        speech: {
          key: "openai",
          displayName: "OpenAI Speech mock",
          capabilities: ["SPEECH"],
          isConfigured: () => true,
          async generateSpeech(request) {
            seenVoiceId = request.voiceId;
            return {
              mimeType: "audio/mpeg",
              bytes: Buffer.alloc(64, 9),
              usage: { estimatedCredits: 1 },
            };
          },
        },
      }),
    );

    const before = await user.agent.get("/api/credits/balance");
    const beforeBalance = before.body.data.balance as number;

    const preview = await user.agent
      .post(`/api/voices/${voiceId}/preview`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ text: "Preview with the selected built-in voice." });
    expect(preview.status).toBe(202);

    await drainJobs(10);

    await expect
      .poll(
        async () => {
          const detail = await user.agent.get(`/api/voices/${voiceId}`);
          return detail.body.data.voice.previewUrl ? "ready" : "pending";
        },
        { timeout: 20_000 },
      )
      .toBe("ready");

    expect(seenVoiceId).toBe("nova");

    const after = await user.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(beforeBalance - 1);
  });

  it("rejects preview for legacy non-OpenAI voice ids when speech=openai", async () => {
    const user = await registerAndLogin(app, {
      email: `legacy_preview_${Date.now()}@example.com`,
    });
    emails.push(user.email);
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    const voice = await prisma.voiceProfile.create({
      data: {
        userId: owner.id,
        name: "Legacy ElevenLabs",
        status: "READY",
        providerKey: "elevenlabs",
        providerVoiceId: "el_legacy_voice_abc123",
        consentAcceptedAt: new Date(),
        consentStatement: "Legacy trained voice consent statement here.",
        metadata: { source: "legacy" },
      },
    });

    setAIRegistryForTests(
      createAIRegistry({
        speech: {
          key: "openai",
          displayName: "OpenAI Speech mock",
          capabilities: ["SPEECH"],
          isConfigured: () => true,
          async generateSpeech() {
            throw new Error("must not call speech for legacy id");
          },
        },
      }),
    );

    const preview = await user.agent
      .post(`/api/voices/${voice.id}/preview`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ text: "This should fail before the provider call." });
    expect(preview.status).toBe(400);
    expect(String(preview.body.error?.message ?? "")).toMatch(
      /built-in OpenAI voice/i,
    );
  });
});
