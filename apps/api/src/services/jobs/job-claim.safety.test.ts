import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import {
  claimNextJob,
  enqueueJob,
  reclaimStaleRunningJobs,
} from "./job.service.js";

async function claimUntil(
  workerPrefix: string,
  jobId: string,
  rounds = 30,
) {
  for (let i = 0; i < rounds; i += 1) {
    const claimed = await claimNextJob(`${workerPrefix}-${i}`);
    if (!claimed) return null;
    if (claimed.id === jobId) return claimed;
    // Leave unrelated jobs RUNNING so they are not re-claimed in this test;
    // mark them FAILED to avoid poisoning the shared test DB queue.
    await prisma.backgroundJob.update({
      where: { id: claimed.id },
      data: {
        status: "FAILED",
        lockedAt: null,
        lockedBy: null,
        errorMessage: "phase910-test-skip-unrelated",
      },
    });
  }
  return null;
}

describe("job claim multi-worker safety", () => {
  const emails: string[] = [];

  afterAll(async () => {
    for (const email of emails) {
      await cleanupUserByEmail(email);
    }
  });

  it("does not allow two workers to claim the same job", async () => {
    const app = buildTestApp();
    const user = await registerAndLogin(app);
    emails.push(user.email);
    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    const job = await enqueueJob({
      userId: dbUser.id,
      type: "EMAIL_SEND",
      payload: { deliveryId: "00000000-0000-4000-8000-000000000001" },
      idempotencyKey: `phase910-claim-${Date.now()}-${Math.random()}`,
    });

    const [a, b, c, d] = await Promise.all([
      claimNextJob("worker-a"),
      claimNextJob("worker-b"),
      claimNextJob("worker-c"),
      claimNextJob("worker-d"),
    ]);

    const hits = [a, b, c, d].filter((j) => j?.id === job.id);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.status).toBe("RUNNING");

    // Cleanup any other jobs this race picked up.
    for (const j of [a, b, c, d]) {
      if (j) {
        await prisma.backgroundJob.update({
          where: { id: j.id },
          data: {
            status: "FAILED",
            lockedAt: null,
            lockedBy: null,
            errorMessage: "phase910-test-cleanup",
          },
        });
      }
    }
  });

  it("reclaims stale RUNNING locks so another worker can proceed", async () => {
    const app = buildTestApp();
    const user = await registerAndLogin(app);
    emails.push(user.email);
    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    const job = await enqueueJob({
      userId: dbUser.id,
      type: "EMAIL_SEND",
      payload: { deliveryId: "00000000-0000-4000-8000-000000000002" },
      idempotencyKey: `phase910-stale-${Date.now()}-${Math.random()}`,
    });

    const claimed = await claimUntil("worker-crash", job.id);
    expect(claimed?.id).toBe(job.id);

    await prisma.backgroundJob.update({
      where: { id: job.id },
      data: { lockedAt: new Date(Date.now() - 60_000) },
    });

    const reclaimed = await reclaimStaleRunningJobs(10_000);
    expect(reclaimed).toBeGreaterThanOrEqual(1);

    const fresh = await prisma.backgroundJob.findUniqueOrThrow({
      where: { id: job.id },
    });
    expect(fresh.status).toBe("QUEUED");

    const again = await claimUntil("worker-recovery", job.id);
    expect(again?.id).toBe(job.id);
    expect(again?.lockedBy?.startsWith("worker-recovery")).toBe(true);

    await prisma.backgroundJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        lockedAt: null,
        lockedBy: null,
        errorMessage: "phase910-test-cleanup",
      },
    });
  });
});
