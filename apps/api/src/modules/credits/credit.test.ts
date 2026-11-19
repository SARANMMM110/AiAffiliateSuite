import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { applyCreditTransaction } from "./credit.service.js";

const emails: string[] = [];

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("credit ledger", () => {
  const app = buildTestApp();

  it("exposes balance and records initial allocation when configured", async () => {
    const { agent, email } = await registerAndLogin(app);
    emails.push(email);

    const balance = await agent.get("/api/credits/balance");
    expect(balance.status).toBe(200);
    expect(balance.body.data.balance).toBe(100);

    const tx = await agent.get("/api/credits/transactions");
    expect(tx.status).toBe(200);
    expect(tx.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(tx.body.data.items[0].type).toBe("INITIAL_ALLOCATION");
  });

  it("deducts credits atomically and rejects overdraft", async () => {
    const { email } = await registerAndLogin(app);
    emails.push(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });

    const first = await applyCreditTransaction({
      userId: user.id,
      type: "AI_GENERATION",
      amount: -40,
      description: "Test deduction",
    });
    expect(first.balance).toBe(60);

    await expect(
      applyCreditTransaction({
        userId: user.id,
        type: "AI_GENERATION",
        amount: -1000,
        description: "Should fail",
      }),
    ).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" });
  });

  it("handles concurrent deductions safely", async () => {
    const { email } = await registerAndLogin(app, {
      email: `concurrent_${Date.now()}@example.com`,
    });
    emails.push(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });

    // Start with 100; fire 10 concurrent deductions of 20 → only 5 can succeed.
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        applyCreditTransaction({
          userId: user.id,
          type: "AI_GENERATION",
          amount: -20,
          description: `Concurrent ${i}`,
        }),
      ),
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(5);
    expect(rejected.length).toBe(5);

    const account = await prisma.creditAccount.findUniqueOrThrow({
      where: { userId: user.id },
    });
    expect(account.balance).toBe(0);
  });
});
