import type { PlanCode, Role } from "@aas/shared";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: Role;
  isActive: boolean;
  planCode: PlanCode | null;
  agencyOwnerId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AuthUser;
      sessionId?: string;
    }
  }
}

export {};
