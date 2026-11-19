import type {
  AgencyChangeSubUserPlanInput,
  AgencyCreateSubUserInput,
  AgencyInviteSubUserInput,
  AgencyMembership,
  PlanCode,
  Tier1PlanCode,
} from "@aas/shared";
import { TIER1_PLAN_CODES } from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { generateToken, hashPassword, hashToken } from "../../utils/crypto.js";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from "../../utils/errors.js";
import { ensureCreditAccount } from "../credits/credit.service.js";
import { buildInviteUrl } from "../invites/invites.service.js";
import { getPlanByCode } from "../plans/plans.service.js";

function assertTier1(planCode: string): asserts planCode is Tier1PlanCode {
  if (!(TIER1_PLAN_CODES as readonly string[]).includes(planCode)) {
    throw badRequest("Sub-users may only receive Tier 1 plans");
  }
}

async function requireAgencyOwner(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { plan: true },
  });
  if (!user?.plan || !user.plan.allowsSubUsers) {
    throw forbidden("Agency plan required to manage sub-users");
  }
  return user;
}

async function countSeats(agencyOwnerId: string) {
  return prisma.agencyMembership.count({
    where: {
      agencyOwnerId,
      status: { in: ["INVITED", "ACTIVE"] },
    },
  });
}

export async function listAgencyMembers(ownerUserId: string) {
  await requireAgencyOwner(ownerUserId);
  const rows = await prisma.agencyMembership.findMany({
    where: { agencyOwnerId: ownerUserId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => serializeMembership(row));
}

export async function inviteAgencySubUser(
  ownerUserId: string,
  input: AgencyInviteSubUserInput,
) {
  const owner = await requireAgencyOwner(ownerUserId);
  assertTier1(input.planCode);
  const plan = await getPlanByCode(input.planCode);
  const email = input.email.trim().toLowerCase();

  const seats = await countSeats(owner.id);
  if (owner.plan!.seatLimit != null && seats >= owner.plan!.seatLimit) {
    throw forbidden("Agency seat limit reached");
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw conflict("A user with this email already exists");

  const rawToken = generateToken(32);
  const membership = await prisma.agencyMembership.create({
    data: {
      agencyOwnerId: owner.id,
      email,
      fullName: input.fullName?.trim() || null,
      status: "INVITED",
      assignedPlanCode: plan.code,
      assignedPlanId: plan.id,
      inviteTokenHash: hashToken(rawToken),
      invitedById: owner.id,
    },
  });

  // Also create a registration invite so /register?invite= works uniformly.
  await prisma.registrationInvite.create({
    data: {
      tokenHash: hashToken(rawToken),
      label: `Agency invite · ${email}`,
      planCode: plan.code,
      planId: plan.id,
      email,
      maxUses: 1,
      createdById: owner.id,
    },
  });

  const inviteUrl = buildInviteUrl(rawToken);
  let emailSent = false;
  let emailError: string | null = null;

  if (input.deliveryMethod === "email") {
    const sent = await sendAgencyInviteEmail({
      to: email,
      inviteeName: input.fullName?.trim() || null,
      inviterName: owner.fullName || owner.email,
      planCode: plan.code,
      inviteUrl,
      membershipId: membership.id,
    });
    emailSent = sent.ok;
    emailError = sent.ok ? null : sent.error;
  }

  return {
    membership: serializeMembership(membership, rawToken),
    inviteUrl,
    deliveryMethod: input.deliveryMethod ?? "link",
    emailSent,
    emailError,
  };
}

async function sendAgencyInviteEmail(args: {
  to: string;
  inviteeName: string | null;
  inviterName: string;
  planCode: string;
  inviteUrl: string;
  membershipId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { getTransactionalDeliveryProvider } = await import(
    "../../services/email/delivery.registry.js"
  );
  const cfg = env();
  const provider = getTransactionalDeliveryProvider();
  const greeting = args.inviteeName ? `Hi ${args.inviteeName},` : "Hi,";
  const subject = `You're invited to ${cfg.APP_NAME}`;
  const text = [
    greeting,
    "",
    `${args.inviterName} invited you to join their agency on ${cfg.APP_NAME} (${args.planCode}).`,
    "",
    `Create your account with this registration link:`,
    args.inviteUrl,
    "",
    "This invite is single-use and locked to your email address.",
  ].join("\n");
  const html = `
    <p>${greeting}</p>
    <p><strong>${escapeHtml(args.inviterName)}</strong> invited you to join their agency on <strong>${escapeHtml(cfg.APP_NAME)}</strong> (${escapeHtml(args.planCode)}).</p>
    <p><a href="${escapeHtml(args.inviteUrl)}">Accept invite &amp; register</a></p>
    <p style="color:#64748b;font-size:13px">Or paste this link into your browser:<br/>${escapeHtml(args.inviteUrl)}</p>
    <p style="color:#64748b;font-size:13px">This invite is single-use and locked to your email address.</p>
  `.trim();

  const result = await provider.send({
    to: args.to,
    subject,
    text,
    html,
    fromName: cfg.SMTP_FROM_NAME || cfg.APP_NAME,
    fromEmail: cfg.SMTP_FROM_EMAIL,
    idempotencyKey: `agency-invite:${args.membershipId}`,
  });

  if (!result.ok) {
    return { ok: false, error: result.error || "Failed to send invite email" };
  }
  return { ok: true };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function createAgencySubUser(
  ownerUserId: string,
  input: AgencyCreateSubUserInput,
) {
  const owner = await requireAgencyOwner(ownerUserId);
  assertTier1(input.planCode);
  const plan = await getPlanByCode(input.planCode);
  const email = input.email.trim().toLowerCase();

  const seats = await countSeats(owner.id);
  if (owner.plan!.seatLimit != null && seats >= owner.plan!.seatLimit) {
    throw forbidden("Agency seat limit reached");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict("A user with this email already exists");

  const passwordHash = await hashPassword(input.password);
  const cfg = env();

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        fullName: input.fullName.trim(),
        role: "USER",
        planCode: plan.code,
        planId: plan.id,
        agencyOwnerId: owner.id,
      },
    });
    await ensureCreditAccount(user.id, plan.monthlyCredits || cfg.INITIAL_CREDITS, tx);
    const membership = await tx.agencyMembership.create({
      data: {
        agencyOwnerId: owner.id,
        memberUserId: user.id,
        email,
        fullName: input.fullName.trim(),
        status: "ACTIVE",
        assignedPlanCode: plan.code,
        assignedPlanId: plan.id,
        invitedById: owner.id,
        acceptedAt: new Date(),
      },
    });
    return { user, membership };
  });

  return {
    membership: serializeMembership(result.membership),
    userId: result.user.id,
  };
}

export async function changeAgencySubUserPlan(
  ownerUserId: string,
  membershipId: string,
  input: AgencyChangeSubUserPlanInput,
) {
  await requireAgencyOwner(ownerUserId);
  assertTier1(input.planCode);
  const plan = await getPlanByCode(input.planCode);

  const membership = await prisma.agencyMembership.findFirst({
    where: { id: membershipId, agencyOwnerId: ownerUserId },
  });
  if (!membership) throw notFound("Sub-user not found");

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.agencyMembership.update({
      where: { id: membership.id },
      data: {
        assignedPlanCode: plan.code,
        assignedPlanId: plan.id,
      },
    });
    if (membership.memberUserId) {
      await tx.user.update({
        where: { id: membership.memberUserId },
        data: { planCode: plan.code, planId: plan.id },
      });
    }
    return row;
  });

  return serializeMembership(updated);
}

function serializeMembership(
  row: {
    id: string;
    email: string;
    fullName: string | null;
    status: AgencyMembership["status"];
    assignedPlanCode: PlanCode;
    memberUserId: string | null;
    createdAt: Date;
    acceptedAt: Date | null;
  },
  rawToken?: string,
): AgencyMembership {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    status: row.status,
    assignedPlanCode: row.assignedPlanCode,
    memberUserId: row.memberUserId,
    createdAt: row.createdAt.toISOString(),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
    ...(rawToken ? { inviteUrl: buildInviteUrl(rawToken) } : {}),
  };
}
