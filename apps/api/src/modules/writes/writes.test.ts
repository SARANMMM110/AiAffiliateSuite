import { afterAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";

const emails: string[] = [];

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("writes API", () => {
  const app = buildTestApp();

  it("generates writing drafts and deducts credits", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);

    const before = await user.agent.get("/api/credits/balance");
    const beforeBalance = before.body.data.balance as number;

    const emailDraft = await user.agent
      .post("/api/writes/generate")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        kind: "EMAIL",
        topic: "Launch announcement for an affiliate offer",
        audience: "list subscribers",
      });

    expect(emailDraft.status).toBe(201);
    expect(emailDraft.body.data.writing.content.length).toBeGreaterThan(20);
    expect(emailDraft.body.data.writing.creditCost).toBe(1);

    const after = await user.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(beforeBalance - 1);

    const history = await user.agent.get("/api/writes");
    expect(history.status).toBe(200);
    expect(history.body.data.items.length).toBeGreaterThanOrEqual(1);
  });
});
