import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import {
  createAIRegistry,
  setAIRegistryForTests,
} from "../../services/ai/registry.js";
import { processVoicePreviewJob } from "./voice.service.js";
import {
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { buildTestApp } from "../../test/helpers.js";

const emails: string[] = [];

afterEach(async () => {
  setAIRegistryForTests(null);
  for (const email of emails.splice(0)) {
    await cleanupUserByEmail(email);
  }
});

describe("voice preview storage MIME/extension", () => {
  const app = buildTestApp();

  async function createReadyVoice(emailPrefix: string) {
    const user = await registerAndLogin(app, {
      email: `${emailPrefix}_${Date.now()}@example.com`,
    });
    emails.push(user.email);
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });
    const voice = await prisma.voiceProfile.create({
      data: {
        userId: owner.id,
        name: "Preview MIME Voice",
        status: "READY",
        providerKey: "test",
        providerVoiceId: "test-voice-id",
        consentAcceptedAt: new Date(),
        consentStatement: "I confirm I own this voice and authorize AI use.",
      },
    });
    return { user, owner, voice };
  }

  it("stores MP3 preview with .mp3 key when provider returns audio/mpeg", async () => {
    const { owner, voice } = await createReadyVoice("vp_mp3");
    setAIRegistryForTests(
      createAIRegistry({
        speech: {
          key: "openai",
          displayName: "OpenAI Speech",
          capabilities: ["SPEECH"],
          isConfigured: () => true,
          async generateSpeech() {
            return {
              mimeType: "audio/mpeg",
              bytes: Buffer.alloc(64, 7),
              usage: { estimatedCredits: 1 },
            };
          },
        },
      }),
    );

    const result = await processVoicePreviewJob({
      voiceProfileId: voice.id,
      text: "Preview storage mime check.",
      providerVoiceId: "alloy",
      userId: owner.id,
      creditCost: 0,
      debitTransactionId: null,
    });

    const asset = await prisma.generatedAsset.findUniqueOrThrow({
      where: { id: result.assetId },
    });
    expect(asset.mimeType).toBe("audio/mpeg");
    expect(asset.storageKey.endsWith(".mp3")).toBe(true);
    expect(asset.storageKey.endsWith(".wav")).toBe(false);
    expect(asset.userId).toBe(owner.id);
  });

  it("stores WAV preview with .wav key when provider returns audio/wav", async () => {
    const { owner, voice } = await createReadyVoice("vp_wav");
    setAIRegistryForTests(
      createAIRegistry({
        speech: {
          key: "test",
          displayName: "Test Speech",
          capabilities: ["SPEECH"],
          isConfigured: () => true,
          async generateSpeech() {
            return {
              mimeType: "audio/wav",
              bytes: Buffer.alloc(64, 3),
              usage: { estimatedCredits: 1 },
            };
          },
        },
      }),
    );

    const result = await processVoicePreviewJob({
      voiceProfileId: voice.id,
      text: "Preview wav storage mime check.",
      providerVoiceId: "test-voice",
      userId: owner.id,
      creditCost: 0,
      debitTransactionId: null,
    });

    const asset = await prisma.generatedAsset.findUniqueOrThrow({
      where: { id: result.assetId },
    });
    expect(asset.mimeType).toBe("audio/wav");
    expect(asset.storageKey.endsWith(".wav")).toBe(true);
    expect(asset.userId).toBe(owner.id);
  });
});
