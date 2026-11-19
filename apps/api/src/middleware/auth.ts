import type { NextFunction, Request, Response } from "express";
import type { Role } from "@aas/shared";
import { env } from "../config/env.js";
import { prisma } from "../database/prisma.js";
import { hashToken } from "../utils/crypto.js";
import { forbidden, unauthorized } from "../utils/errors.js";
import type { AuthUser } from "../types/express.js";

function toAuthUser(user: {
  id: string;
  email: string;
  fullName: string | null;
  role: Role;
  isActive: boolean;
  planCode?: AuthUser["planCode"];
  agencyOwnerId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    planCode: user.planCode ?? null,
    agencyOwnerId: user.agencyOwnerId ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function loadSession(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const cfg = env();
    const raw = req.cookies?.[cfg.SESSION_COOKIE_NAME] as string | undefined;
    if (!raw) {
      next();
      return;
    }

    const tokenHash = hashToken(raw);
    const session = await prisma.userSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      !session.user.isActive
    ) {
      next();
      return;
    }

    req.user = toAuthUser(session.user);
    req.sessionId = session.id;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(unauthorized());
    return;
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(forbidden("Insufficient role"));
      return;
    }
    next();
  };
}
