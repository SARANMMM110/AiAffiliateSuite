import { randomUUID } from "node:crypto";
import type {
  BackgroundJobStatus,
  BackgroundJobType,
  Prisma,
} from "@prisma/client";
import { prisma } from "../../database/prisma.js";

export type EnqueueJobInput = {
  userId: string;
  type: BackgroundJobType;
  payload?: Prisma.InputJsonValue;
  resourceType?: string;
  resourceId?: string;
  idempotencyKey?: string;
  maxAttempts?: number;
};

export async function enqueueJob(input: EnqueueJobInput) {
  if (input.idempotencyKey) {
    const existing = await prisma.backgroundJob.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) {
      // In-flight jobs are idempotent. Terminal jobs free the key so a new
      // attempt can be enqueued (e.g. regenerate after success/failure).
      if (existing.status === "QUEUED" || existing.status === "RUNNING") {
        return existing;
      }
      await prisma.backgroundJob.update({
        where: { id: existing.id },
        data: {
          idempotencyKey: `${input.idempotencyKey}:archived:${existing.id}`,
        },
      });
    }
  }

  return prisma.backgroundJob.create({
    data: {
      userId: input.userId,
      type: input.type,
      payload: input.payload ?? {},
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      idempotencyKey: input.idempotencyKey,
      maxAttempts: input.maxAttempts ?? 3,
      status: "QUEUED",
    },
  });
}

/**
 * Re-queue RUNNING jobs whose lock lease expired (worker crash / freeze).
 * Does not increment attemptCount — the original claim already counted.
 */
export async function reclaimStaleRunningJobs(staleAfterMs: number) {
  const cutoff = new Date(Date.now() - staleAfterMs);
  const result = await prisma.backgroundJob.updateMany({
    where: {
      status: "RUNNING",
      lockedAt: { lt: cutoff },
    },
    data: {
      status: "QUEUED",
      lockedAt: null,
      lockedBy: null,
      errorMessage: "Reclaimed after stale lock lease",
    },
  });
  return result.count;
}

/**
 * Atomically claim the oldest eligible QUEUED job for MySQL/MariaDB.
 * Uses a transaction + SELECT ... FOR UPDATE (SKIP LOCKED / RETURNING are Postgres-only).
 */
export async function claimNextJob(workerId: string) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM BackgroundJob
      WHERE status = 'QUEUED'
        AND attemptCount < maxAttempts
      ORDER BY createdAt ASC
      LIMIT 1
      FOR UPDATE
    `;
    const id = rows[0]?.id;
    if (!id) return null;

    return tx.backgroundJob.update({
      where: { id },
      data: {
        status: "RUNNING",
        lockedAt: new Date(),
        lockedBy: workerId,
        startedAt: new Date(),
        attemptCount: { increment: 1 },
      },
    });
  });
}

export async function completeJob(
  jobId: string,
  result?: Prisma.InputJsonValue,
) {
  return prisma.backgroundJob.update({
    where: { id: jobId },
    data: {
      status: "SUCCEEDED",
      progress: 100,
      result: result ?? {},
      finishedAt: new Date(),
      lockedAt: null,
      lockedBy: null,
    },
  });
}

export async function failJob(jobId: string, message: string, retry = false) {
  const job = await prisma.backgroundJob.findUniqueOrThrow({
    where: { id: jobId },
  });
  const canRetry = retry && job.attemptCount < job.maxAttempts;
  return prisma.backgroundJob.update({
    where: { id: jobId },
    data: {
      status: canRetry ? "QUEUED" : "FAILED",
      errorMessage: message.slice(0, 2000),
      finishedAt: canRetry ? null : new Date(),
      lockedAt: null,
      lockedBy: null,
    },
  });
}

export async function updateJobProgress(jobId: string, progress: number) {
  return prisma.backgroundJob.update({
    where: { id: jobId },
    data: { progress: Math.max(0, Math.min(100, Math.round(progress))) },
  });
}

export async function listJobsForResource(
  userId: string,
  resourceType: string,
  resourceId: string,
) {
  return prisma.backgroundJob.findMany({
    where: { userId, resourceType, resourceId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export function newWorkerId() {
  return `worker-${randomUUID().slice(0, 8)}`;
}

export type JobHandler = (job: {
  id: string;
  userId: string;
  type: BackgroundJobType;
  status: BackgroundJobStatus;
  payload: Prisma.JsonValue;
  resourceType: string | null;
  resourceId: string | null;
}) => Promise<Prisma.InputJsonValue | void>;
