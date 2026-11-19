import request from "supertest";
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

describe("auth API", () => {
  const app = buildTestApp();

  it("registers, returns current user, and logs out", async () => {
    const { agent, email, res, csrf } = await registerAndLogin(app);
    emails.push(email);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(email);
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(email);

    const logout = await agent
      .post("/api/auth/logout")
      .set("X-CSRF-Token", csrf ?? "");
    expect(logout.status).toBe(200);

    const meAfter = await agent.get("/api/auth/me");
    expect(meAfter.status).toBe(401);
  });

  it("rejects invalid login credentials", async () => {
    const { email, password } = await registerAndLogin(app);
    emails.push(email);

    const bad = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "WrongPass1" });

    expect(bad.status).toBe(401);
    expect(bad.body.success).toBe(false);

    const ok = await request.agent(app)
      .post("/api/auth/login")
      .send({ email, password });
    expect(ok.status).toBe(200);
  });

  it("rejects weak registration passwords", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "weak@example.com", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("protects authenticated routes", async () => {
    const res = await request(app).get("/api/credits/balance");
    expect(res.status).toBe(401);
  });
});
