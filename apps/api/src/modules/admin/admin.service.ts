import type { BackgroundJobStatus, Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { notFound } from "../../utils/errors.js";
import {
  applyCreditTransaction,
  listCreditTransactions,
} from "../credits/credit.service.js";

const JOB_STATUSES = new Set<BackgroundJobStatus>([
  "QUEUED",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
]);

export async function listAdminUsers(input: {
  page: number;
  pageSize: number;
  q?: string;
}) {
  const where: Prisma.UserWhereInput = input.q
    ? {
        OR: [
          { email: { contains: input.q } },
          { fullName: { contains: input.q } },
        ],
      }
    : {};

  const [total, items] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        creditAccount: { select: { balance: true } },
      },
    }),
  ]);

  return {
    items: items.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
      creditBalance: u.creditAccount?.balance ?? 0,
    })),
    page: input.page,
    pageSize: input.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
  };
}

export async function getAdminUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      creditAccount: { select: { id: true, balance: true } },
      _count: {
        select: {
          projects: true,
          pages: true,
          videoProjects: true,
          emailCampaigns: true,
          backgroundJobs: true,
        },
      },
    },
  });
  if (!user) throw notFound("User not found");

  const ledger = await listCreditTransactions(userId, 1, 20);

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      creditBalance: user.creditAccount?.balance ?? 0,
      counts: user._count,
    },
    recentLedger: ledger.items.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      previousBalance: t.previousBalance,
      resultingBalance: t.resultingBalance,
      description: t.description,
      referenceId: t.referenceId,
      metadata: t.metadata,
      createdAt: t.createdAt.toISOString(),
    })),
  };
}

export async function adjustUserCreditsAsAdmin(input: {
  targetUserId: string;
  adminUserId: string;
  amount: number;
  description: string;
}) {
  const target = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true },
  });
  if (!target) throw notFound("User not found");

  const result = await applyCreditTransaction({
    userId: input.targetUserId,
    type: "ADMIN_ADJUSTMENT",
    amount: input.amount,
    description: input.description,
    referenceId: `admin-adjust:${input.adminUserId}:${Date.now()}`,
    metadata: { adminUserId: input.adminUserId },
  });

  return {
    balance: result.balance,
    transaction: result.transaction,
  };
}

export async function listAdminJobs(input: {
  page: number;
  pageSize: number;
  status?: string;
}) {
  const status =
    input.status && JOB_STATUSES.has(input.status as BackgroundJobStatus)
      ? (input.status as BackgroundJobStatus)
      : undefined;
  const where: Prisma.BackgroundJobWhereInput = status ? { status } : {};

  const [total, items] = await Promise.all([
    prisma.backgroundJob.count({ where }),
    prisma.backgroundJob.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        id: true,
        userId: true,
        type: true,
        status: true,
        progress: true,
        attemptCount: true,
        maxAttempts: true,
        resourceType: true,
        resourceId: true,
        lockedBy: true,
        lockedAt: true,
        errorMessage: true,
        createdAt: true,
        finishedAt: true,
      },
    }),
  ]);

  return {
    items: items.map((j) => ({
      ...j,
      lockedAt: j.lockedAt?.toISOString() ?? null,
      createdAt: j.createdAt.toISOString(),
      finishedAt: j.finishedAt?.toISOString() ?? null,
      // Never return job payloads — may contain provider/internal details.
    })),
    page: input.page,
    pageSize: input.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
  };
}
