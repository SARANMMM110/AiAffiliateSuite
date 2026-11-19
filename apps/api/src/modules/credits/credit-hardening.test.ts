import { afterAll, afterEach, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { setAIRegistryForTests, createAIRegistry } from "../../services/ai/registry.js";
import { AIProviderError } from "../../services/ai/types.js";
import { applyCreditTransaction } from "./credit.service.js";
import { prisma } from "../../database/prisma.js";

const emails: string[] = [];

afterEach(() => {
  setAIRegistryForTests(null);
});

afterAll(async () => {
  setAIRegistryForTests(null);
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("credit hardening", () => {
  const app = buildTestApp();

  it("rejects insufficient balance before generation", async () => {
    const user = await registerAndLogin(app, {
      email: `poor_${Date.now()}@example.com`,
    });
    emails.push(user.email);
    const row = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    // Drain credits to zero.
    await applyCreditTransaction({
      userId: row.id,
      type: "AI_GENERATION",
      amount: -100,
      description: "Drain for insufficient test",
    });

    const res = await user.agent
      .post("/api/writes/generate")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ kind: "EMAIL", topic: "Should fail for balance" });

    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe("INSUFFICIENT_CREDITS");
  });

  it("refunds credits when AI generation fails after debit", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);

    setAIRegistryForTests(
      createAIRegistry({
        text: {
          key: "failing",
          displayName: "Failing",
          capabilities: ["TEXT"],
          isConfigured: () => true,
          async generateText() {
            throw new AIProviderError("PROVIDER_ERROR", "forced failure");
          },
        },
      }),
    );

    const before = await user.agent.get("/api/credits/balance");
    const beforeBalance = before.body.data.balance as number;

    const res = await user.agent
      .post("/api/writes/generate")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ kind: "POST", topic: "Forced provider failure case" });

    expect(res.status).toBe(400);

    const after = await user.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(beforeBalance);

    const tx = await user.agent.get("/api/credits/transactions");
    const types = tx.body.data.items.map(
      (item: { type: string }) => item.type,
    ) as string[];
    expect(types).toContain("AI_GENERATION");
    expect(types).toContain("REFUND");

    setAIRegistryForTests(null);
  });

  it("records a single debit for a successful generation", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);

    const before = await user.agent.get("/api/credits/balance");
    const beforeBalance = before.body.data.balance as number;

    const res = await user.agent
      .post("/api/writes/generate")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        kind: "DESCRIPTION",
        productName: "Sample Widget",
        features: "Battery powered. Portable.",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.writing.creditCost).toBe(1);

    const after = await user.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(beforeBalance - 1);
  });

  it("handles concurrent generation requests without overdraft", async () => {
    const user = await registerAndLogin(app, {
      email: `write_conc_${Date.now()}@example.com`,
    });
    emails.push(user.email);
    const row = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });

    // Leave only 3 credits so at most 3 of 8 concurrent 1-credit writes succeed.
    await applyCreditTransaction({
      userId: row.id,
      type: "AI_GENERATION",
      amount: -97,
      description: "Drain for concurrent write test",
    });

    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        user.agent
          .post("/api/writes/generate")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({ kind: "POST", topic: "Concurrent generation request" }),
      ),
    );

    const ok = results.filter((r) => r.status === 201);
    const blocked = results.filter((r) => r.status === 402);
    expect(ok.length).toBe(3);
    expect(blocked.length).toBe(5);

    const after = await user.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(0);
  });

  it("treats repeated identical payloads as separate billable requests", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);

    const payload = {
      kind: "EMAIL" as const,
      topic: "Same topic for duplicate request check",
    };

    const first = await user.agent
      .post("/api/writes/generate")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send(payload);
    const second = await user.agent
      .post("/api/writes/generate")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send(payload);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.data.writing.id).not.toBe(second.body.data.writing.id);

    const tx = await user.agent.get("/api/credits/transactions");
    const generationCount = tx.body.data.items.filter(
      (item: { type: string }) => item.type === "AI_GENERATION",
    ).length;
    expect(generationCount).toBeGreaterThanOrEqual(2);
  });
});
