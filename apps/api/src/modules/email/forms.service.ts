import { randomBytes } from "node:crypto";
import {
  CreateSubscriptionFormSchema,
  OptInFormDesignSchema,
  UpdateSubscriptionFormSchema,
} from "@aas/shared";
import type { z } from "zod";
import { prisma } from "../../database/prisma.js";
import { badRequest, notFound } from "../../utils/errors.js";
import { normalizeEmail } from "./email.utils.js";
import { setMarketingConsent } from "./subscribers.service.js";

type CreateFormInput = z.infer<typeof CreateSubscriptionFormSchema>;
type UpdateFormInput = z.infer<typeof UpdateSubscriptionFormSchema>;

const defaultDesign = OptInFormDesignSchema.parse({});

function mergeDesign(existing: unknown, patch?: Partial<typeof defaultDesign>) {
  const base = OptInFormDesignSchema.parse(
    existing && typeof existing === "object" ? existing : {},
  );
  return OptInFormDesignSchema.parse({ ...base, ...(patch ?? {}) });
}

export async function createSubscriptionForm(
  userId: string,
  input: CreateFormInput,
) {
  if (input.listId) {
    const list = await prisma.emailList.findFirst({
      where: { id: input.listId, userId },
    });
    if (!list) throw badRequest("Invalid listId");
  }
  return prisma.subscriptionForm.create({
    data: {
      userId,
      name: input.name.trim(),
      publicKey: randomBytes(24).toString("hex"),
      listId: input.listId ?? null,
      requireConsent: input.requireConsent ?? true,
      doubleOptIn: input.doubleOptIn ?? false,
      successMessage: input.successMessage ?? "Thank you for subscribing!",
      isActive: input.isActive ?? true,
      design: mergeDesign(null, input.design),
    },
  });
}

export async function listSubscriptionForms(userId: string) {
  return prisma.subscriptionForm.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getSubscriptionForm(userId: string, id: string) {
  const form = await prisma.subscriptionForm.findFirst({
    where: { id, userId },
  });
  if (!form) throw notFound("Form not found");
  return form;
}

export async function updateSubscriptionForm(
  userId: string,
  id: string,
  input: UpdateFormInput,
) {
  const existing = await getSubscriptionForm(userId, id);
  if (input.listId) {
    const list = await prisma.emailList.findFirst({
      where: { id: input.listId, userId },
    });
    if (!list) throw badRequest("Invalid listId");
  }

  return prisma.subscriptionForm.update({
    where: { id },
    data: {
      name: input.name?.trim() ?? existing.name,
      listId:
        input.listId === undefined ? existing.listId : (input.listId ?? null),
      requireConsent: input.requireConsent ?? existing.requireConsent,
      doubleOptIn: input.doubleOptIn ?? existing.doubleOptIn,
      successMessage: input.successMessage ?? existing.successMessage,
      isActive: input.isActive ?? existing.isActive,
      design:
        input.design !== undefined
          ? mergeDesign(existing.design, input.design)
          : undefined,
    },
  });
}

export async function deleteSubscriptionForm(userId: string, id: string) {
  const form = await prisma.subscriptionForm.findFirst({ where: { id, userId } });
  if (!form) throw notFound("Form not found");
  await prisma.subscriptionForm.delete({ where: { id } });
  return { deleted: true as const };
}

export async function publicSubscribe(
  publicKey: string,
  input: {
    email: string;
    firstName?: string;
    lastName?: string;
    consent: boolean;
  },
  meta: { ipAddress?: string; userAgent?: string },
) {
  const form = await prisma.subscriptionForm.findUnique({
    where: { publicKey },
  });
  if (!form) throw notFound("Subscription form not found");
  if (!form.isActive) throw badRequest("This form is not active");

  if (form.requireConsent && input.consent !== true) {
    throw badRequest("Consent is required");
  }

  const emailNormalized = normalizeEmail(input.email);
  let subscriber = await prisma.subscriber.findUnique({
    where: {
      userId_emailNormalized: {
        userId: form.userId,
        emailNormalized,
      },
    },
  });

  // Suppressed/bounced/complained contacts must not re-enter marketing via public forms.
  if (
    subscriber &&
    (subscriber.status === "SUPPRESSED" ||
      subscriber.status === "BOUNCED" ||
      subscriber.status === "COMPLAINED")
  ) {
    return {
      accepted: true as const,
      message: form.successMessage,
      // Do not reveal suppression details publicly.
    };
  }

  if (!subscriber) {
    subscriber = await prisma.subscriber.create({
      data: {
        userId: form.userId,
        email: input.email.trim(),
        emailNormalized,
        firstName: input.firstName,
        lastName: input.lastName,
        source: `form:${form.id}`,
        marketingConsent: false,
      },
    });
  }

  if (form.listId) {
    try {
      await prisma.emailListMember.create({
        data: { listId: form.listId, subscriberId: subscriber.id },
      });
    } catch {
      // already a member
    }
  }

  if (input.consent === true && !form.doubleOptIn) {
    await setMarketingConsent(form.userId, subscriber.id, {
      marketingConsent: true,
      source: `form:${form.publicKey}`,
      method: "public_form",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  return {
    accepted: true as const,
    message: form.successMessage,
    doubleOptIn: form.doubleOptIn,
  };
}

export async function getPublicForm(publicKey: string) {
  const form = await prisma.subscriptionForm.findUnique({
    where: { publicKey },
  });
  if (!form || !form.isActive) throw notFound("Subscription form not found");
  return {
    name: form.name,
    publicKey: form.publicKey,
    requireConsent: form.requireConsent,
    successMessage: form.successMessage,
    design: mergeDesign(form.design),
  };
}
