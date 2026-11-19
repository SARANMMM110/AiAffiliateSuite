import type { CreateAutomationInput } from "@aas/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { enqueueJob } from "../../services/jobs/job.service.js";
import { badRequest, notFound } from "../../utils/errors.js";
import { marketingEligibility } from "./email.utils.js";
import { queueMarketingSend } from "./delivery.service.js";
import { assignTags, removeTag } from "./tags.service.js";
import { addListMembers, removeListMember } from "./lists.service.js";

const STARTERS: CreateAutomationInput[] = [
  {
    name: "Welcome sequence",
    description: "Send a welcome email when someone joins a list",
    triggerType: "list_join",
    triggerConfig: {},
    steps: [
      {
        order: 0,
        type: "SEND_EMAIL",
        config: {
          subject: "Welcome, {{subscriber.firstName}}",
          htmlContent:
            "<p>Welcome {{subscriber.firstName}}! <a href=\"{{unsubscribe_url}}\">Unsubscribe</a></p>",
          textContent:
            "Welcome {{subscriber.firstName}}!\n\nUnsubscribe: {{unsubscribe_url}}",
        },
      },
      { order: 1, type: "WAIT", config: { hours: 48 } },
      {
        order: 2,
        type: "SEND_EMAIL",
        config: {
          subject: "Getting started tips",
          htmlContent:
            "<p>Here are a few tips. <a href=\"{{unsubscribe_url}}\">Unsubscribe</a></p>",
          textContent: "Here are a few tips.\n\nUnsubscribe: {{unsubscribe_url}}",
        },
      },
    ],
  },
  {
    name: "Educational follow-up",
    description: "Nurture after subscription completes",
    triggerType: "subscription_complete",
    steps: [
      {
        order: 0,
        type: "SEND_EMAIL",
        config: {
          subject: "Your next step",
          htmlContent:
            "<p>Thanks for confirming. <a href=\"{{unsubscribe_url}}\">Unsubscribe</a></p>",
          textContent: "Thanks for confirming.\n\nUnsubscribe: {{unsubscribe_url}}",
        },
      },
    ],
  },
];

export async function ensureStarterAutomations(userId: string) {
  const count = await prisma.emailAutomation.count({
    where: { userId, isStarter: true },
  });
  if (count > 0) return;
  for (const starter of STARTERS) {
    await createAutomation(userId, starter, true);
  }
}

export async function createAutomation(
  userId: string,
  input: CreateAutomationInput,
  isStarter = false,
) {
  return prisma.$transaction(async (tx) => {
    const automation = await tx.emailAutomation.create({
      data: {
        userId,
        name: input.name,
        description: input.description,
        triggerType: input.triggerType,
        triggerConfig: (input.triggerConfig ?? {}) as Prisma.InputJsonValue,
        status: "DRAFT",
        isStarter,
      },
    });
    for (const step of input.steps ?? []) {
      await tx.automationStep.create({
        data: {
          automationId: automation.id,
          order: step.order,
          type: step.type,
          config: step.config as Prisma.InputJsonValue,
        },
      });
    }
    return automation;
  });
}

export async function listAutomations(userId: string) {
  await ensureStarterAutomations(userId);
  return prisma.emailAutomation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { steps: true, enrollments: true } } },
  });
}

export async function getAutomation(userId: string, id: string) {
  const row = await prisma.emailAutomation.findFirst({
    where: { id, userId },
    include: { steps: { orderBy: { order: "asc" } } },
  });
  if (!row) throw notFound("Automation not found");
  return row;
}

export async function setAutomationStatus(
  userId: string,
  id: string,
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED",
) {
  await getAutomation(userId, id);
  return prisma.emailAutomation.update({
    where: { id },
    data: { status },
  });
}

export async function deleteAutomation(userId: string, id: string) {
  const row = await getAutomation(userId, id);
  if (row.status === "ACTIVE") {
    throw badRequest("Pause or archive the automation before deleting");
  }
  await prisma.emailAutomation.delete({ where: { id } });
  return { deleted: true as const };
}

export async function enrollSubscribers(
  userId: string,
  automationId: string,
  subscriberIds: string[],
) {
  const automation = await getAutomation(userId, automationId);
  if (automation.status !== "ACTIVE" && automation.triggerType !== "manual") {
    // manual enroll allowed for testing while draft? require ACTIVE for safety
  }
  if (automation.status === "ARCHIVED") {
    throw badRequest("Cannot enroll into archived automation");
  }

  const results = { enrolled: 0, skipped: 0 };
  for (const subscriberId of subscriberIds) {
    const sub = await prisma.subscriber.findFirst({
      where: { id: subscriberId, userId },
    });
    if (!sub) {
      results.skipped += 1;
      continue;
    }
    const existing = await prisma.automationEnrollment.findUnique({
      where: {
        automationId_subscriberId: { automationId, subscriberId },
      },
    });
    if (existing) {
      results.skipped += 1;
      continue;
    }
    const enrollment = await prisma.automationEnrollment.create({
      data: {
        automationId,
        subscriberId,
        status: "ACTIVE",
        currentStep: 0,
        nextRunAt: new Date(),
      },
    });
    await enqueueJob({
      userId,
      type: "EMAIL_AUTOMATION_STEP",
      resourceType: "automation_enrollment",
      resourceId: enrollment.id,
      idempotencyKey: `automation-step:${enrollment.id}:0`,
      payload: { enrollmentId: enrollment.id },
      maxAttempts: 3,
    });
    results.enrolled += 1;
  }
  return results;
}

export async function listEnrollments(userId: string, automationId: string) {
  await getAutomation(userId, automationId);
  return prisma.automationEnrollment.findMany({
    where: { automationId, automation: { userId } },
    orderBy: { enrolledAt: "desc" },
    take: 100,
    include: {
      subscriber: {
        select: { id: true, email: true, status: true, marketingConsent: true },
      },
      executions: { orderBy: { stepOrder: "asc" } },
    },
  });
}

export async function cancelEnrollment(
  userId: string,
  enrollmentId: string,
) {
  const enrollment = await prisma.automationEnrollment.findFirst({
    where: { id: enrollmentId, automation: { userId } },
  });
  if (!enrollment) throw notFound("Enrollment not found");
  return prisma.automationEnrollment.update({
    where: { id: enrollmentId },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });
}

/**
 * Safe condition evaluation — allowlisted fields/ops only (no SQL / no eval).
 * Config shape:
 *   { field, op, value, nextStepOnTrue?, nextStepOnFalse?, requireMarketingConsent? }
 * or combinator form:
 *   { combinator: "and"|"or", conditions: [{field,op,value}], nextStepOnTrue?, nextStepOnFalse? }
 */
function evaluateAutomationCondition(
  config: Record<string, unknown>,
  subscriber: {
    email: string;
    firstName: string | null;
    lastName: string | null;
    status: string;
    marketingConsent: boolean;
  },
): boolean {
  if (config.requireMarketingConsent === true && !subscriber.marketingConsent) {
    return false;
  }

  const allowedFields = new Set([
    "status",
    "marketingConsent",
    "email",
    "firstName",
    "lastName",
  ]);
  const allowedOps = new Set(["eq", "neq", "contains", "isTrue", "isFalse"]);

  const evalOne = (c: Record<string, unknown>): boolean => {
    const field = String(c.field ?? "");
    const op = String(c.op ?? "eq");
    if (!allowedFields.has(field) || !allowedOps.has(op)) return false;
    const raw =
      field === "marketingConsent"
        ? subscriber.marketingConsent
        : field === "status"
          ? subscriber.status
          : field === "email"
            ? subscriber.email
            : field === "firstName"
              ? subscriber.firstName
              : subscriber.lastName;
    if (op === "isTrue") return raw === true;
    if (op === "isFalse") return raw === false;
    const value = c.value;
    if (op === "eq") return String(raw ?? "") === String(value ?? "");
    if (op === "neq") return String(raw ?? "") !== String(value ?? "");
    if (op === "contains") {
      return String(raw ?? "")
        .toLowerCase()
        .includes(String(value ?? "").toLowerCase());
    }
    return false;
  };

  if (Array.isArray(config.conditions) && config.conditions.length > 0) {
    const parts = config.conditions.map((c) =>
      evalOne((c ?? {}) as Record<string, unknown>),
    );
    return config.combinator === "or" ? parts.some(Boolean) : parts.every(Boolean);
  }

  if (config.field) return evalOne(config);
  // No condition fields → pass (unless requireMarketingConsent already failed).
  return true;
}

export async function processAutomationStep(enrollmentId: string) {
  const enrollment = await prisma.automationEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      automation: { include: { steps: { orderBy: { order: "asc" } } } },
      subscriber: true,
    },
  });
  if (!enrollment) throw new Error("Enrollment not found");
  if (
    enrollment.status === "CANCELLED" ||
    enrollment.status === "COMPLETED" ||
    enrollment.status === "FAILED"
  ) {
    return { skipped: true, status: enrollment.status };
  }
  if (enrollment.automation.status === "PAUSED") {
    return { skipped: true, reason: "automation_paused" };
  }

  const step = enrollment.automation.steps.find(
    (s) => s.order === enrollment.currentStep,
  );
  if (!step) {
    await prisma.automationEnrollment.update({
      where: { id: enrollmentId },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    return { completed: true };
  }

  // Fresh subscriber read — consent/suppression may have changed during WAIT.
  const subscriber = await prisma.subscriber.findUniqueOrThrow({
    where: { id: enrollment.subscriberId },
  });

  // Stop marketing email steps (and cancel journey) when ineligible.
  if (step.type === "SEND_EMAIL") {
    const el = marketingEligibility(subscriber);
    if (!el.ok) {
      await prisma.automationEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
      await prisma.automationExecution.create({
        data: {
          enrollmentId,
          stepOrder: step.order,
          status: "cancelled",
          result: { reason: el.reason },
        },
      });
      return { cancelled: true, reason: el.reason };
    }
  }

  // Idempotent step execution
  const prior = await prisma.automationExecution.findUnique({
    where: {
      enrollmentId_stepOrder: {
        enrollmentId,
        stepOrder: step.order,
      },
    },
  });
  if (prior?.status === "succeeded") {
    return advance(enrollment, step.order);
  }

  const config = (step.config ?? {}) as Record<string, unknown>;
  try {
    if (step.type === "WAIT") {
      const hours = Number(config.hours ?? 0);
      const minutes = Number(config.minutes ?? 0);
      if (
        !Number.isFinite(hours) ||
        !Number.isFinite(minutes) ||
        hours < 0 ||
        minutes < 0
      ) {
        throw new Error("Invalid wait duration");
      }
      // Cap at 30 days to avoid unbounded schedules.
      const delayMs = Math.min(
        hours * 3600_000 + minutes * 60_000,
        30 * 24 * 3600_000,
      );
      const nextRunAt = new Date(Date.now() + delayMs);
      await prisma.automationExecution.upsert({
        where: {
          enrollmentId_stepOrder: { enrollmentId, stepOrder: step.order },
        },
        create: {
          enrollmentId,
          stepOrder: step.order,
          status: "succeeded",
          result: { waitUntil: nextRunAt.toISOString() },
        },
        update: { status: "succeeded" },
      });
      await prisma.automationEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "WAITING",
          currentStep: step.order + 1,
          nextRunAt,
        },
      });
      await enqueueJob({
        userId: enrollment.automation.userId,
        type: "EMAIL_AUTOMATION_STEP",
        resourceType: "automation_enrollment",
        resourceId: enrollmentId,
        idempotencyKey: `automation-step:${enrollmentId}:${step.order + 1}:${nextRunAt.toISOString()}`,
        payload: { enrollmentId, notBefore: nextRunAt.toISOString() },
        maxAttempts: 3,
      });
      return { waiting: true, nextRunAt };
    }

    if (step.type === "SEND_EMAIL") {
      await queueMarketingSend({
        userId: enrollment.automation.userId,
        subscriberId: enrollment.subscriberId,
        automationId: enrollment.automationId,
        enrollmentId,
        subject: String(config.subject ?? "Update"),
        htmlContent: String(config.htmlContent ?? "<p>Hello</p>"),
        textContent: String(config.textContent ?? "Hello"),
        idempotencyKey: `automation:${enrollment.automationId}:enrollment:${enrollmentId}:step:${step.order}`,
      });
    }
    if (step.type === "ADD_TAG" && typeof config.tagId === "string") {
      await assignTags(enrollment.automation.userId, enrollment.subscriberId, [
        config.tagId,
      ]);
    }
    if (step.type === "REMOVE_TAG" && typeof config.tagId === "string") {
      await removeTag(
        enrollment.automation.userId,
        enrollment.subscriberId,
        config.tagId,
      );
    }
    if (step.type === "ADD_TO_LIST" && typeof config.listId === "string") {
      await addListMembers(enrollment.automation.userId, config.listId, [
        enrollment.subscriberId,
      ]);
    }
    if (step.type === "REMOVE_FROM_LIST" && typeof config.listId === "string") {
      await removeListMember(
        enrollment.automation.userId,
        config.listId,
        enrollment.subscriberId,
      );
    }
    if (step.type === "CONDITION") {
      const passed = evaluateAutomationCondition(config, subscriber);
      const nextOnTrue =
        typeof config.nextStepOnTrue === "number"
          ? config.nextStepOnTrue
          : step.order + 1;
      const nextOnFalse =
        typeof config.nextStepOnFalse === "number"
          ? config.nextStepOnFalse
          : -1; // -1 => cancel
      const nextStep = passed ? nextOnTrue : nextOnFalse;

      await prisma.automationExecution.upsert({
        where: {
          enrollmentId_stepOrder: { enrollmentId, stepOrder: step.order },
        },
        create: {
          enrollmentId,
          stepOrder: step.order,
          status: "succeeded",
          result: { type: step.type, passed, nextStep },
        },
        update: {
          status: "succeeded",
          result: { type: step.type, passed, nextStep },
        },
      });

      if (nextStep < 0) {
        await prisma.automationEnrollment.update({
          where: { id: enrollmentId },
          data: { status: "CANCELLED", cancelledAt: new Date() },
        });
        return { cancelled: true, reason: "condition_false" };
      }

      await prisma.automationEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "ACTIVE",
          currentStep: nextStep,
          nextRunAt: new Date(),
        },
      });
      await enqueueJob({
        userId: enrollment.automation.userId,
        type: "EMAIL_AUTOMATION_STEP",
        resourceType: "automation_enrollment",
        resourceId: enrollmentId,
        idempotencyKey: `automation-step:${enrollmentId}:${nextStep}`,
        payload: { enrollmentId },
        maxAttempts: 3,
      });
      return { branched: true, passed, nextStep };
    }

    await prisma.automationExecution.upsert({
      where: {
        enrollmentId_stepOrder: { enrollmentId, stepOrder: step.order },
      },
      create: {
        enrollmentId,
        stepOrder: step.order,
        status: "succeeded",
        result: { type: step.type },
      },
      update: { status: "succeeded", result: { type: step.type } },
    });

    return advance(enrollment, step.order);
  } catch (error) {
    await prisma.automationExecution.upsert({
      where: {
        enrollmentId_stepOrder: { enrollmentId, stepOrder: step.order },
      },
      create: {
        enrollmentId,
        stepOrder: step.order,
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "failed",
      },
      update: {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "failed",
      },
    });
    throw error;
  }
}

async function advance(
  enrollment: { id: string; automation: { userId: string; id: string } },
  stepOrder: number,
) {
  const next = stepOrder + 1;
  await prisma.automationEnrollment.update({
    where: { id: enrollment.id },
    data: { status: "ACTIVE", currentStep: next, nextRunAt: new Date() },
  });
  await enqueueJob({
    userId: enrollment.automation.userId,
    type: "EMAIL_AUTOMATION_STEP",
    resourceType: "automation_enrollment",
    resourceId: enrollment.id,
    idempotencyKey: `automation-step:${enrollment.id}:${next}`,
    payload: { enrollmentId: enrollment.id },
    maxAttempts: 3,
  });
  return { advanced: true, next };
}

export async function onListJoined(userId: string, listId: string, subscriberId: string) {
  const automations = await prisma.emailAutomation.findMany({
    where: {
      userId,
      status: "ACTIVE",
      triggerType: "list_join",
    },
  });
  for (const auto of automations) {
    const cfg = (auto.triggerConfig ?? {}) as { listId?: string };
    if (cfg.listId && cfg.listId !== listId) continue;
    try {
      await enrollSubscribers(userId, auto.id, [subscriberId]);
    } catch (e) {
      if (!(e instanceof Error && e.message.includes("Unique"))) {
        // ignore duplicate enroll conflicts
      }
    }
  }
}

export async function processDueAutomationWaits() {
  const due = await prisma.automationEnrollment.findMany({
    where: {
      status: "WAITING",
      nextRunAt: { lte: new Date() },
    },
    take: 50,
  });
  for (const e of due) {
    await enqueueJob({
      userId: (
        await prisma.emailAutomation.findUniqueOrThrow({
          where: { id: e.automationId },
        })
      ).userId,
      type: "EMAIL_AUTOMATION_STEP",
      resourceType: "automation_enrollment",
      resourceId: e.id,
      idempotencyKey: `automation-step:${e.id}:due:${e.nextRunAt?.toISOString() ?? "now"}`,
      payload: { enrollmentId: e.id },
      maxAttempts: 3,
    });
  }
  return { queued: due.length };
}
