import request from "supertest";
import type { Express } from "express";
import { createApp } from "../app.js";
import { loadEnv, resetEnvCache } from "../config/env.js";
import { prisma } from "../database/prisma.js";

export function buildTestApp(): Express {
  resetEnvCache();
  loadEnv();
  return createApp();
}

function parseCookies(setCookie: string[] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of setCookie ?? []) {
    const [pair] = raw.split(";");
    const idx = pair?.indexOf("=") ?? -1;
    if (!pair || idx <= 0) continue;
    const key = pair.slice(0, idx);
    const value = pair.slice(idx + 1);
    out[key] = value;
  }
  return out;
}

export async function ensureTestInviteToken(planCode: string = "UNLIMITED") {
  const { seedPlans, getPlanByCode } = await import(
    "../modules/plans/plans.service.js"
  );
  await seedPlans();
  const plan = await getPlanByCode(planCode as never);
  const { generateToken, hashToken, hashPassword } = await import(
    "../utils/crypto.js"
  );

  let admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin) {
    admin = await prisma.user.create({
      data: {
        email: `admin_test_${Date.now()}@example.com`,
        passwordHash: await hashPassword("AdminSecret123"),
        fullName: "Test Admin",
        role: "ADMIN",
      },
    });
  }

  const rawToken = generateToken(32);
  await prisma.registrationInvite.create({
    data: {
      tokenHash: hashToken(rawToken),
      label: "Test invite",
      planCode: plan.code,
      planId: plan.id,
      maxUses: 1000,
      createdById: admin.id,
    },
  });
  return rawToken;
}

export async function registerAndLogin(
  app: Express,
  overrides?: {
    email?: string;
    password?: string;
    fullName?: string;
    inviteToken?: string;
  },
) {
  const email =
    overrides?.email ??
    `user_${Date.now()}_${Math.random().toString(16).slice(2)}@example.com`;
  const password = overrides?.password ?? "Secret123";
  const inviteToken =
    overrides?.inviteToken ?? (await ensureTestInviteToken("UNLIMITED"));

  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({
    email,
    password,
    fullName: overrides?.fullName ?? "Test User",
    inviteToken,
  });

  const cookies = parseCookies(res.headers["set-cookie"] as string[] | undefined);
  const csrf = cookies.aas_csrf;

  return { agent, email, password, res, csrf, inviteToken };
}

/** Create + train a READY personal custom voice (mock provider). */
export async function createReadyPersonalVoiceForUser(
  agent: ReturnType<typeof request.agent>,
  csrf: string | undefined,
  name = "Test Personal Voice",
) {
  const created = await agent
    .post("/api/voices")
    .set("X-CSRF-Token", csrf ?? "")
    .send({ name, consentConfirmed: true });
  if (created.status !== 201) {
    throw new Error(
      `create voice failed: ${created.status} ${JSON.stringify(created.body)}`,
    );
  }
  const voiceId = created.body.data.voice.id as string;
  const sample = Buffer.alloc(12_000);
  sample.write("RIFF", 0);
  sample.write("WAVE", 8);
  const trained = await agent
    .post(`/api/voices/${voiceId}/train`)
    .set("X-CSRF-Token", csrf ?? "")
    .attach("sample", sample, {
      filename: "sample.wav",
      contentType: "audio/wav",
    });
  if (trained.status !== 202) {
    throw new Error(
      `train voice failed: ${trained.status} ${JSON.stringify(trained.body)}`,
    );
  }
  const { drainJobs } = await import("../services/jobs/worker.js");
  await drainJobs(8);
  for (let i = 0; i < 40; i += 1) {
    const status = await agent.get(`/api/voices/${voiceId}/training-status`);
    if (status.body?.data?.status === "READY") {
      return voiceId;
    }
    if (status.body?.data?.status === "FAILED") {
      throw new Error(status.body?.data?.job?.errorMessage ?? "train failed");
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("personal voice training timed out in test helper");
}

export async function cleanupUserByEmail(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;
  await prisma.automationExecution.deleteMany({
    where: { enrollment: { automation: { userId: user.id } } },
  });
  await prisma.automationEnrollment.deleteMany({
    where: { automation: { userId: user.id } },
  });
  await prisma.automationStep.deleteMany({
    where: { automation: { userId: user.id } },
  });
  await prisma.emailAutomation.deleteMany({ where: { userId: user.id } });
  await prisma.emailEvent.deleteMany({
    where: { delivery: { userId: user.id } },
  });
  await prisma.emailDelivery.deleteMany({ where: { userId: user.id } });
  await prisma.emailCampaignRecipient.deleteMany({
    where: { campaign: { userId: user.id } },
  });
  await prisma.emailCampaign.deleteMany({ where: { userId: user.id } });
  await prisma.emailDraft.deleteMany({ where: { userId: user.id } });
  await prisma.emailTemplate.deleteMany({ where: { userId: user.id } });
  await prisma.subscriptionForm.deleteMany({ where: { userId: user.id } });
  await prisma.consentEvent.deleteMany({ where: { userId: user.id } });
  await prisma.emailSegment.deleteMany({ where: { userId: user.id } });
  await prisma.subscriberTag.deleteMany({
    where: { subscriber: { userId: user.id } },
  });
  await prisma.emailListMember.deleteMany({
    where: { list: { userId: user.id } },
  });
  await prisma.emailTag.deleteMany({ where: { userId: user.id } });
  await prisma.emailList.deleteMany({ where: { userId: user.id } });
  await prisma.subscriber.deleteMany({ where: { userId: user.id } });
  await prisma.writeGeneration.deleteMany({ where: { userId: user.id } });
  await prisma.landingPage.deleteMany({ where: { userId: user.id } });
  await prisma.videoRender.deleteMany({
    where: { videoProject: { userId: user.id } },
  });
  await prisma.videoScene.deleteMany({
    where: { videoProject: { userId: user.id } },
  });
  await prisma.videoProject.deleteMany({ where: { userId: user.id } });
  await prisma.voiceTrainingJob.deleteMany({ where: { userId: user.id } });
  await prisma.voiceProfile.deleteMany({ where: { userId: user.id } });
  await prisma.backgroundJob.deleteMany({ where: { userId: user.id } });
  await prisma.creditTransaction.deleteMany({ where: { userId: user.id } });
  await prisma.creditAccount.deleteMany({ where: { userId: user.id } });
  await prisma.project.deleteMany({ where: { userId: user.id } });
  // Bonus Studio / campaign children first (campaign<->bonus/bundle/thumbnail
  // implicit join rows are removed when either side is deleted).
  await prisma.bonusBundleItem.deleteMany({
    where: {
      OR: [
        { bundle: { userId: user.id } },
        { bonus: { userId: user.id } },
      ],
    },
  });
  await prisma.bonusResource.deleteMany({
    where: { bonus: { userId: user.id } },
  });
  await prisma.bonusBundle.deleteMany({ where: { userId: user.id } });
  await prisma.bonus.deleteMany({ where: { userId: user.id } });
  await prisma.thumbnail.deleteMany({ where: { userId: user.id } });
  await prisma.campaignAsset.deleteMany({
    where: { campaign: { userId: user.id } },
  });
  await prisma.campaignEvent.deleteMany({
    where: { OR: [{ userId: user.id }, { campaign: { userId: user.id } }] },
  });
  await prisma.campaignActivity.deleteMany({
    where: { OR: [{ userId: user.id }, { campaign: { userId: user.id } }] },
  });
  await prisma.campaign.deleteMany({ where: { userId: user.id } });
  await prisma.generatedAsset.deleteMany({ where: { userId: user.id } });
  await prisma.userSession.deleteMany({ where: { userId: user.id } });
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
}
