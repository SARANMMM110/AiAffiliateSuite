import type {
  CreateCreditPurchaseEnquiryInput,
  CreditPurchaseEnquiry,
  CreditPurchaseEnquiryStatus,
  UpdateCreditPurchaseEnquiryInput,
} from "@aas/shared";
import { quoteCreditPurchaseUsdCents } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { badRequest, notFound } from "../../utils/errors.js";
import { applyCreditTransaction } from "./credit.service.js";

function toDto(
  row: {
    id: string;
    userId: string;
    creditsRequested: number;
    quotedUsdCents: number;
    status: CreditPurchaseEnquiryStatus;
    note: string | null;
    adminNote: string | null;
    fulfilledAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    user?: { email: string; fullName: string | null } | null;
  },
  includeAdminFields = false,
): CreditPurchaseEnquiry {
  return {
    id: row.id,
    userId: row.userId,
    userEmail: row.user?.email,
    userFullName: row.user?.fullName ?? null,
    creditsRequested: row.creditsRequested,
    quotedUsdCents: row.quotedUsdCents,
    status: row.status,
    note: row.note,
    ...(includeAdminFields
      ? {
          adminNote: row.adminNote,
          fulfilledAt: row.fulfilledAt?.toISOString() ?? null,
          updatedAt: row.updatedAt.toISOString(),
        }
      : {}),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createCreditPurchaseEnquiry(
  userId: string,
  input: CreateCreditPurchaseEnquiryInput,
) {
  const quotedUsdCents = quoteCreditPurchaseUsdCents(input.creditsRequested);
  const row = await prisma.creditPurchaseEnquiry.create({
    data: {
      userId,
      creditsRequested: input.creditsRequested,
      quotedUsdCents,
      note: input.note?.trim() || null,
      status: "PENDING",
    },
    include: { user: { select: { email: true, fullName: true } } },
  });
  return toDto(row, true);
}

export async function listMyCreditPurchaseEnquiries(
  userId: string,
  page = 1,
  pageSize = 20,
) {
  const where = { userId };
  const [total, rows] = await Promise.all([
    prisma.creditPurchaseEnquiry.count({ where }),
    prisma.creditPurchaseEnquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return {
    items: rows.map((r) => toDto(r)),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listAdminCreditPurchaseEnquiries(params: {
  page?: number;
  pageSize?: number;
  status?: CreditPurchaseEnquiryStatus;
}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const where = params.status ? { status: params.status } : {};
  const [total, rows] = await Promise.all([
    prisma.creditPurchaseEnquiry.count({ where }),
    prisma.creditPurchaseEnquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { email: true, fullName: true } } },
    }),
  ]);
  return {
    items: rows.map((r) => toDto(r, true)),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function updateAdminCreditPurchaseEnquiry(
  enquiryId: string,
  input: UpdateCreditPurchaseEnquiryInput,
) {
  const existing = await prisma.creditPurchaseEnquiry.findUnique({
    where: { id: enquiryId },
  });
  if (!existing) throw notFound("Enquiry not found");

  if (
    existing.status === "FULFILLED" &&
    input.status &&
    input.status !== "FULFILLED"
  ) {
    throw badRequest("Fulfilled enquiries cannot change status");
  }

  const row = await prisma.creditPurchaseEnquiry.update({
    where: { id: enquiryId },
    data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.adminNote !== undefined
        ? { adminNote: input.adminNote }
        : {}),
    },
    include: { user: { select: { email: true, fullName: true } } },
  });
  return toDto(row, true);
}

/** Mark enquiry fulfilled and credit the user ledger (offline payment confirmed). */
export async function fulfillAdminCreditPurchaseEnquiry(
  enquiryId: string,
  adminUserId: string,
) {
  const existing = await prisma.creditPurchaseEnquiry.findUnique({
    where: { id: enquiryId },
  });
  if (!existing) throw notFound("Enquiry not found");
  if (existing.status === "FULFILLED") {
    throw badRequest("Enquiry already fulfilled");
  }
  if (existing.status === "CANCELLED") {
    throw badRequest("Cancelled enquiries cannot be fulfilled");
  }

  const result = await applyCreditTransaction({
    userId: existing.userId,
    amount: existing.creditsRequested,
    type: "PURCHASE",
    description: `Credit purchase fulfilled (${existing.creditsRequested} credits)`,
    referenceId: `credit-enquiry:${existing.id}`,
    metadata: {
      enquiryId: existing.id,
      quotedUsdCents: existing.quotedUsdCents,
      fulfilledByAdminId: adminUserId,
    },
  });

  const row = await prisma.creditPurchaseEnquiry.update({
    where: { id: enquiryId },
    data: {
      status: "FULFILLED",
      fulfilledAt: new Date(),
    },
    include: { user: { select: { email: true, fullName: true } } },
  });

  return {
    enquiry: toDto(row, true),
    balance: result.balance,
  };
}
