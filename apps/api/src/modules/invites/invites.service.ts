import type {
  CreateRegistrationInviteInput,
  PlanCode,
  RegistrationInvite,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { generateToken, hashToken } from "../../utils/crypto.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { getPlanByCode } from "../plans/plans.service.js";

function inviteBaseUrl() {
  return env().WEB_ORIGIN.replace(/\/$/, "");
}

export function buildInviteUrl(rawToken: string) {
  return `${inviteBaseUrl()}/register?invite=${encodeURIComponent(rawToken)}`;
}

export async function createRegistrationInvite(
  adminUserId: string,
  input: CreateRegistrationInviteInput,
) {
  const plan = await getPlanByCode(input.planCode);
  const rawToken = generateToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const invite = await prisma.registrationInvite.create({
    data: {
      tokenHash,
      label: input.label?.trim() || null,
      planCode: plan.code,
      planId: plan.id,
      email: input.email?.trim().toLowerCase() || null,
      maxUses: input.maxUses ?? 1,
      expiresAt,
      createdById: adminUserId,
    },
    include: { plan: true },
  });

  return {
    invite: serializeInvite(invite, rawToken),
    rawToken,
  };
}

export async function listRegistrationInvites(opts?: {
  page?: number;
  pageSize?: number;
}) {
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 20;
  const [total, rows] = await Promise.all([
    prisma.registrationInvite.count(),
    prisma.registrationInvite.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { plan: true },
    }),
  ]);

  return {
    items: rows.map((row) => serializeInvite(row)),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function revokeRegistrationInvite(inviteId: string) {
  const invite = await prisma.registrationInvite.findUnique({
    where: { id: inviteId },
  });
  if (!invite) throw notFound("Invite not found");
  const updated = await prisma.registrationInvite.update({
    where: { id: inviteId },
    data: { status: "REVOKED" },
    include: { plan: true },
  });
  return serializeInvite(updated);
}

export async function resolveActiveInvite(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const invite = await prisma.registrationInvite.findUnique({
    where: { tokenHash },
    include: { plan: true },
  });
  if (!invite) throw badRequest("Invalid registration invite");
  if (invite.status === "REVOKED") throw forbidden("This invite was revoked");
  if (invite.status === "EXHAUSTED") {
    throw forbidden("This invite has no remaining uses");
  }
  if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
    await prisma.registrationInvite.update({
      where: { id: invite.id },
      data: { status: "EXPIRED" },
    });
    throw forbidden("This invite has expired");
  }
  if (invite.useCount >= invite.maxUses) {
    await prisma.registrationInvite.update({
      where: { id: invite.id },
      data: { status: "EXHAUSTED" },
    });
    throw forbidden("This invite has no remaining uses");
  }
  return invite;
}

export async function consumeInvite(opts: {
  inviteId: string;
  userId: string;
  planCode: PlanCode;
}) {
  const invite = await prisma.registrationInvite.update({
    where: { id: opts.inviteId },
    data: {
      useCount: { increment: 1 },
      acceptedUserId: opts.userId,
      acceptedAt: new Date(),
    },
  });
  if (invite.useCount >= invite.maxUses) {
    await prisma.registrationInvite.update({
      where: { id: opts.inviteId },
      data: { status: "EXHAUSTED" },
    });
  }
  return invite;
}

function serializeInvite(
  invite: {
    id: string;
    label: string | null;
    planCode: PlanCode;
    email: string | null;
    status: RegistrationInvite["status"];
    maxUses: number;
    useCount: number;
    expiresAt: Date | null;
    createdAt: Date;
    plan: { name: string };
  },
  rawToken?: string,
): RegistrationInvite {
  return {
    id: invite.id,
    label: invite.label,
    planCode: invite.planCode,
    planName: invite.plan.name,
    email: invite.email,
    status: invite.status,
    maxUses: invite.maxUses,
    useCount: invite.useCount,
    expiresAt: invite.expiresAt?.toISOString() ?? null,
    createdAt: invite.createdAt.toISOString(),
    ...(rawToken
      ? {
          token: rawToken,
          inviteUrl: buildInviteUrl(rawToken),
        }
      : {}),
  };
}
