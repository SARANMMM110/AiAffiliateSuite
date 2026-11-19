import type { CreditTransactionType, Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.js";
import { insufficientCredits, notFound } from "../../utils/errors.js";

export type LedgerInput = {
  userId: string;
  type: CreditTransactionType;
  amount: number;
  description: string;
  referenceId?: string | null;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Apply a credit ledger entry atomically.
 * Positive amount credits the account; negative amount deducts.
 * Never allows resulting balance below zero.
 */
export async function applyCreditTransaction(input: LedgerInput) {
  if (input.amount === 0) {
    throw insufficientCredits("Credit amount must be non-zero");
  }

  return prisma.$transaction(async (tx) => {
    const account = await tx.creditAccount.findUnique({
      where: { userId: input.userId },
    });

    if (!account) {
      throw notFound("Credit account not found");
    }

    const previousBalance = account.balance;
    const absAmount = Math.abs(input.amount);

    if (input.amount < 0 && previousBalance < absAmount) {
      throw insufficientCredits(
        `Insufficient credits: need ${absAmount}, have ${previousBalance}`,
      );
    }

    // Atomic conditional update avoids lost updates under concurrency.
    const updated =
      input.amount < 0
        ? await tx.creditAccount.updateMany({
            where: {
              id: account.id,
              balance: { gte: absAmount },
            },
            data: { balance: { decrement: absAmount } },
          })
        : await tx.creditAccount.updateMany({
            where: { id: account.id },
            data: { balance: { increment: absAmount } },
          });

    if (updated.count !== 1) {
      throw insufficientCredits("Insufficient credits (concurrent update)");
    }

    const fresh = await tx.creditAccount.findUniqueOrThrow({
      where: { id: account.id },
    });

    const transaction = await tx.creditTransaction.create({
      data: {
        userId: input.userId,
        accountId: account.id,
        type: input.type,
        amount: input.amount,
        previousBalance,
        resultingBalance: fresh.balance,
        description: input.description,
        referenceId: input.referenceId ?? null,
        metadata: input.metadata,
      },
    });

    return { accountId: account.id, balance: fresh.balance, transaction };
  });
}

export async function getCreditBalance(userId: string) {
  const account = await prisma.creditAccount.findUnique({
    where: { userId },
  });
  if (!account) {
    throw notFound("Credit account not found");
  }
  return account;
}

export async function listCreditTransactions(
  userId: string,
  page: number,
  pageSize: number,
) {
  const where = { userId };
  const [total, items] = await Promise.all([
    prisma.creditTransaction.count({ where }),
    prisma.creditTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function ensureCreditAccount(
  userId: string,
  initialCredits: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const existing = await tx.creditAccount.findUnique({ where: { userId } });
  if (existing) {
    return existing;
  }

  const account = await tx.creditAccount.create({
    data: {
      userId,
      balance: initialCredits,
    },
  });

  if (initialCredits > 0) {
    await tx.creditTransaction.create({
      data: {
        userId,
        accountId: account.id,
        type: "INITIAL_ALLOCATION",
        amount: initialCredits,
        previousBalance: 0,
        resultingBalance: initialCredits,
        description: "Initial credit allocation",
      },
    });
  }

  return account;
}
