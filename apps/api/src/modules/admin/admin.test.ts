import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../../database/prisma.js";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";

async function promoteAndRelogin(
  app: ReturnType<typeof buildTestApp>,
  login: Awaited<ReturnType<typeof registerAndLogin>>,
) {
  const row = await prisma.user.findUniqueOrThrow({
    where: { email: login.email },
  });
  await prisma.user.update({
    where: { id: row.id },
    data: { role: "ADMIN" },
  });
  await login.agent
    .post("/api/auth/logout")
    .set("X-CSRF-Token", login.csrf ?? "");
  const loginRes = await login.agent.post("/api/auth/login").send({
    email: login.email,
    password: login.password,
  });
  expect(loginRes.status).toBe(200);
  const setCookie = loginRes.headers["set-cookie"] as string[] | undefined;
  const csrfPair = (setCookie ?? [])
    .map((c) => c.split(";")[0])
    .find((p) => p?.startsWith("aas_csrf="));
  const csrf = csrfPair?.slice("aas_csrf=".length);
  return { agent: login.agent, csrf, adminId: row.id };
}

describe("admin API", () => {
  const emails: string[] = [];

  afterAll(async () => {
    for (const email of emails) {
      await cleanupUserByEmail(email);
    }
  });

  it("rejects unauthenticated admin access", async () => {
    const app = buildTestApp();
    const res = await request(app).get("/api/admin/users");
    expect(res.status).toBe(401);
  });

  it("forbids USER role from admin endpoints", async () => {
    const app = buildTestApp();
    const user = await registerAndLogin(app);
    emails.push(user.email);

    expect((await user.agent.get("/api/admin/users")).status).toBe(403);
    expect((await user.agent.get("/api/admin/jobs")).status).toBe(403);
    const target = await prisma.user.findUniqueOrThrow({
      where: { email: user.email },
    });
    expect(
      (
        await user.agent
          .post(`/api/admin/users/${target.id}/credits/adjust`)
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({ amount: 1, description: "should fail" })
      ).status,
    ).toBe(403);
  });

  it("lists, searches, paginates users without sensitive fields", async () => {
    const app = buildTestApp();
    const adminLogin = await registerAndLogin(app, {
      email: `admin_list_${Date.now()}@example.com`,
    });
    const targetLogin = await registerAndLogin(app, {
      email: `target_list_${Date.now()}@example.com`,
      fullName: "Searchable Target",
    });
    emails.push(adminLogin.email, targetLogin.email);
    const admin = await promoteAndRelogin(app, adminLogin);

    const list = await admin.agent.get("/api/admin/users?page=1&pageSize=20");
    expect(list.status).toBe(200);
    expect(list.body.data.page).toBe(1);
    expect(list.body.data.total).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(list.body.data.items)).toBe(true);
    for (const item of list.body.data.items) {
      expect(item.passwordHash).toBeUndefined();
      expect(item.email).toBeTruthy();
      expect(typeof item.creditBalance).toBe("number");
    }

    const search = await admin.agent.get(
      `/api/admin/users?q=${encodeURIComponent(targetLogin.email)}`,
    );
    expect(search.status).toBe(200);
    expect(
      search.body.data.items.some(
        (u: { email: string }) => u.email === targetLogin.email,
      ),
    ).toBe(true);

    const badId = await admin.agent.get(
      "/api/admin/users/not-a-uuid",
    );
    expect(badId.status).toBe(400);
  });

  it("returns user detail, adjusts credits via ledger, lists jobs", async () => {
    const app = buildTestApp();
    const adminLogin = await registerAndLogin(app, {
      email: `admin_adj_${Date.now()}@example.com`,
    });
    const targetLogin = await registerAndLogin(app, {
      email: `target_adj_${Date.now()}@example.com`,
    });
    emails.push(adminLogin.email, targetLogin.email);
    const admin = await promoteAndRelogin(app, adminLogin);
    const target = await prisma.user.findUniqueOrThrow({
      where: { email: targetLogin.email },
    });
    const before = await prisma.creditAccount.findUniqueOrThrow({
      where: { userId: target.id },
    });

    const detail = await admin.agent.get(`/api/admin/users/${target.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.user.email).toBe(targetLogin.email);
    expect(detail.body.data.user.passwordHash).toBeUndefined();
    expect(Array.isArray(detail.body.data.recentLedger)).toBe(true);

    const invalid = await admin.agent
      .post(`/api/admin/users/${target.id}/credits/adjust`)
      .set("X-CSRF-Token", admin.csrf ?? "")
      .send({ amount: 0, description: "zero not allowed" });
    expect(invalid.status).toBe(400);

    const adjust = await admin.agent
      .post(`/api/admin/users/${target.id}/credits/adjust`)
      .set("X-CSRF-Token", admin.csrf ?? "")
      .send({ amount: 7, description: "Phase 9.11 admin credit" });
    expect(adjust.status).toBe(200);
    expect(adjust.body.data.balance).toBe(before.balance + 7);
    expect(adjust.body.data.transaction.type).toBe("ADMIN_ADJUSTMENT");
    expect(adjust.body.data.transaction.metadata).toBeUndefined();

    const ledger = await prisma.creditTransaction.findFirst({
      where: { userId: target.id, type: "ADMIN_ADJUSTMENT" },
      orderBy: { createdAt: "desc" },
    });
    expect(ledger?.amount).toBe(7);
    expect((ledger?.metadata as { adminUserId?: string } | null)?.adminUserId).toBe(
      admin.adminId,
    );

    const jobs = await admin.agent.get("/api/admin/jobs?page=1&pageSize=10");
    expect(jobs.status).toBe(200);
    expect(jobs.body.data.page).toBe(1);
    expect(Array.isArray(jobs.body.data.items)).toBe(true);
    for (const job of jobs.body.data.items) {
      expect(job.payload).toBeUndefined();
    }
  });
});
