import type { Request, Response } from "express";
import type {
  ForgotPasswordInput,
  LoginInput,
  PublicUser,
  RegisterInput,
  ResetPasswordInput,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import {
  generateToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "../../utils/crypto.js";
import {
  badRequest,
  conflict,
  unauthorized,
  validationError,
} from "../../utils/errors.js";
import { ensureCreditAccount } from "../credits/credit.service.js";
import {
  consumeInvite,
  resolveActiveInvite,
} from "../invites/invites.service.js";
import { issueCsrfCookie } from "../../middleware/csrf.js";

function toPublicUser(user: {
  id: string;
  email: string;
  fullName: string | null;
  role: "USER" | "ADMIN";
  isActive: boolean;
  planCode?: PublicUser["planCode"];
  agencyOwnerId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  plan?: {
    name: string;
    tier: NonNullable<PublicUser["planTier"]>;
    code: NonNullable<PublicUser["planCode"]>;
  } | null;
}): PublicUser {
  const planCode = user.planCode ?? user.plan?.code ?? null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    planCode,
    planName: user.plan?.name ?? null,
    planTier: user.plan?.tier ?? null,
    agencyOwnerId: user.agencyOwnerId ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

function setSessionCookie(res: Response, rawToken: string, expiresAt: Date) {
  const cfg = env();
  res.cookie(cfg.SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: cfg.COOKIE_SECURE,
    path: "/",
    expires: expiresAt,
  });
}

function clearSessionCookie(res: Response) {
  const cfg = env();
  res.clearCookie(cfg.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: cfg.COOKIE_SECURE,
    path: "/",
  });
}

export async function registerUser(
  input: RegisterInput,
  req: Request,
  res: Response,
) {
  const email = input.email.trim().toLowerCase();
  const invite = await resolveActiveInvite(input.inviteToken);

  if (invite.email && invite.email !== email) {
    throw badRequest("This invite is locked to a different email address");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw conflict("An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);
  const tokenHash = hashToken(input.inviteToken);

  const user = await prisma.$transaction(async (tx) => {
    const agencyMembership = await tx.agencyMembership.findUnique({
      where: { inviteTokenHash: tokenHash },
    });

    const created = await tx.user.create({
      data: {
        email,
        passwordHash,
        fullName: input.fullName?.trim() || null,
        role: "USER",
        planCode: invite.planCode,
        planId: invite.planId,
        agencyOwnerId: agencyMembership?.agencyOwnerId ?? null,
      },
    });

    await ensureCreditAccount(
      created.id,
      invite.plan.monthlyCredits || env().INITIAL_CREDITS,
      tx,
    );

    if (agencyMembership) {
      await tx.agencyMembership.update({
        where: { id: agencyMembership.id },
        data: {
          memberUserId: created.id,
          status: "ACTIVE",
          acceptedAt: new Date(),
          fullName: created.fullName,
        },
      });
    }

    return created;
  });

  await consumeInvite({
    inviteId: invite.id,
    userId: user.id,
    planCode: invite.planCode,
  });

  await createSession(user.id, req, res);
  issueCsrfCookie(res);
  return toPublicUser({
    ...user,
    plan: invite.plan,
  });
}

export async function loginUser(
  input: LoginInput,
  req: Request,
  res: Response,
) {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: { plan: true },
  });
  if (!user || !user.isActive) {
    throw unauthorized("Invalid email or password");
  }

  const ok = await verifyPassword(user.passwordHash, input.password);
  if (!ok) {
    throw unauthorized("Invalid email or password");
  }

  await createSession(user.id, req, res);
  issueCsrfCookie(res);
  return toPublicUser(user);
}

async function createSession(userId: string, req: Request, res: Response) {
  const cfg = env();
  const rawToken = generateToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(
    Date.now() + cfg.SESSION_TTL_HOURS * 60 * 60 * 1000,
  );

  await prisma.userSession.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
      ipAddress: req.ip?.slice(0, 64) ?? null,
    },
  });

  setSessionCookie(res, rawToken, expiresAt);
}

export async function logoutUser(req: Request, res: Response) {
  if (req.sessionId) {
    await prisma.userSession.update({
      where: { id: req.sessionId },
      data: { revokedAt: new Date() },
    });
  }
  clearSessionCookie(res);
  issueCsrfCookie(res);
}

export async function getCurrentUser(req: Request): Promise<PublicUser> {
  if (!req.user) {
    throw unauthorized();
  }
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { plan: true },
  });
  if (!user || !user.isActive) throw unauthorized();
  return toPublicUser(user);
}

export async function requestPasswordReset(input: ForgotPasswordInput) {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  // Always return the same shape to avoid account enumeration.
  if (!user) {
    return { sent: true as const };
  }

  const cfg = env();
  const rawToken = generateToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(
    Date.now() + cfg.PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
  );

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  if (cfg.NODE_ENV !== "production") {
    return { sent: true as const, resetToken: rawToken };
  }
  return { sent: true as const };
}

export async function resetPassword(input: ResetPasswordInput) {
  const tokenHash = hashToken(input.token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });
  if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
    throw validationError("Invalid or expired reset token");
  }

  const passwordHash = await hashPassword(input.password);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.userSession.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { reset: true as const };
}

export async function previewInvite(rawToken: string) {
  const invite = await resolveActiveInvite(rawToken);
  return {
    planCode: invite.planCode,
    planName: invite.plan.name,
    tier: invite.plan.tier,
    email: invite.email,
    expiresAt: invite.expiresAt?.toISOString() ?? null,
  };
}
