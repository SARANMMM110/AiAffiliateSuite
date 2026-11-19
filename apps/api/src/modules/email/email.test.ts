import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { drainJobs } from "../../services/jobs/worker.js";
import { clearMockSentEmails, getMockSentEmails } from "../../services/email/mock.delivery.provider.js";
import { prisma } from "../../database/prisma.js";

describe("email marketing module", () => {
  const app = buildTestApp();
  let user: Awaited<ReturnType<typeof registerAndLogin>>;
  let other: Awaited<ReturnType<typeof registerAndLogin>>;

  beforeAll(async () => {
    user = await registerAndLogin(app);
    other = await registerAndLogin(app);
    clearMockSentEmails();
  });

  afterAll(async () => {
    await cleanupUserByEmail(user.email);
    await cleanupUserByEmail(other.email);
  });

  function auth(agentUser: typeof user) {
    return {
      agent: agentUser.agent,
      csrf: agentUser.csrf ?? "",
    };
  }

  it("creates subscribers without implied marketing consent", async () => {
    const { agent, csrf } = auth(user);
    const res = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({ email: "lead@example.com", firstName: "Lead" });
    expect(res.status).toBe(201);
    expect(res.body.data.subscriber.marketingConsent).toBe(false);
    expect(res.body.data.subscriber.marketingEligible).toBe(false);
  });

  it("enforces ownership isolation for subscribers", async () => {
    const created = await auth(user)
      .agent.post("/api/email/subscribers")
      .set("X-CSRF-Token", auth(user).csrf)
      .send({ email: "owned@example.com", marketingConsent: true });
    const id = created.body.data.subscriber.id as string;

    const denied = await auth(other)
      .agent.get(`/api/email/subscribers/${id}`)
      .set("X-CSRF-Token", auth(other).csrf);
    expect(denied.status).toBe(404);
  });

  it("supports lists, tags, segments, consent withdrawal and suppression", async () => {
    const { agent, csrf } = auth(user);

    const listRes = await agent
      .post("/api/email/lists")
      .set("X-CSRF-Token", csrf)
      .send({ name: `Buyers ${Date.now()}` });
    expect(listRes.status).toBe(201);
    const listId = listRes.body.data.list.id as string;

    const tagRes = await agent
      .post("/api/email/tags")
      .set("X-CSRF-Token", csrf)
      .send({ name: `vip-${Date.now()}` });
    expect(tagRes.status).toBe(201);
    const tagId = tagRes.body.data.tag.id as string;

    const subRes = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `vip_${Date.now()}@example.com`,
        marketingConsent: true,
        listIds: [listId],
        tagIds: [tagId],
      });
    expect(subRes.status).toBe(201);
    const subId = subRes.body.data.subscriber.id as string;

    const dupMember = await agent
      .post(`/api/email/lists/${listId}/members`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });
    expect(dupMember.status).toBe(200);
    expect(dupMember.body.data.added + dupMember.body.data.skipped).toBe(1);

    const segment = await agent
      .post("/api/email/segments")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Active VIP ${Date.now()}`,
        definition: {
          combinator: "and",
          conditions: [
            { field: "status", op: "eq", value: "ACTIVE" },
            { field: "tagId", op: "in", value: [tagId] },
          ],
        },
      });
    expect(segment.status).toBe(201);

    const preview = await agent
      .post("/api/email/segments/preview")
      .set("X-CSRF-Token", csrf)
      .send({
        definition: {
          combinator: "and",
          conditions: [{ field: "listId", op: "in", value: [listId] }],
        },
      });
    expect(preview.status).toBe(200);
    expect(preview.body.data.total).toBeGreaterThanOrEqual(1);

    const withdraw = await agent
      .post(`/api/email/subscribers/${subId}/consent`)
      .set("X-CSRF-Token", csrf)
      .send({ marketingConsent: false, method: "test" });
    expect(withdraw.status).toBe(200);
    expect(withdraw.body.data.subscriber.status).toBe("UNSUBSCRIBED");
    expect(withdraw.body.data.subscriber.marketingEligible).toBe(false);

    // Deleting list does not delete subscriber
    const delList = await agent
      .delete(`/api/email/lists/${listId}`)
      .set("X-CSRF-Token", csrf);
    expect(delList.status).toBe(200);
    const stillThere = await agent.get(`/api/email/subscribers/${subId}`);
    expect(stillThere.status).toBe(200);
  });

  it("creates public forms with consent and blocks suppressed re-entry", async () => {
    const { agent, csrf } = auth(user);
    const formRes = await agent
      .post("/api/email/forms")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Landing opt-in", requireConsent: true });
    expect(formRes.status).toBe(201);
    const publicKey = formRes.body.data.form.publicKey as string;

    const missingConsent = await agent
      .post(`/api/public/email/subscribe/${publicKey}`)
      .send({ email: "public@example.com", consent: false });
    expect(missingConsent.status).toBe(400);

    const ok = await agent
      .post(`/api/public/email/subscribe/${publicKey}`)
      .send({ email: "public@example.com", consent: true, firstName: "Pub" });
    expect(ok.status).toBe(200);
    expect(ok.body.data.accepted).toBe(true);

    const ownerId = user.res.body.data.user.id as string;
    const sub = await prisma.subscriber.findFirst({
      where: { userId: ownerId, emailNormalized: "public@example.com" },
    });
    expect(sub?.marketingConsent).toBe(true);

    await prisma.subscriber.update({
      where: { id: sub!.id },
      data: {
        status: "SUPPRESSED",
        marketingConsent: false,
        suppressedAt: new Date(),
        suppressReason: "test",
      },
    });

    const again = await agent
      .post(`/api/public/email/subscribe/${publicKey}`)
      .send({ email: "public@example.com", consent: true });
    expect(again.status).toBe(200);
    const after = await prisma.subscriber.findUnique({ where: { id: sub!.id } });
    expect(after?.status).toBe("SUPPRESSED");
    expect(after?.marketingConsent).toBe(false);
  });

  it("sanitizes composer HTML and ensures unsubscribe compliance", async () => {
    const { agent, csrf } = auth(user);
    const sanitized = await agent
      .post("/api/email/drafts")
      .set("X-CSRF-Token", csrf)
      .send({
        name: "Sanitize me",
        subject: "Hi",
        htmlContent: "<script>alert(1)</script><p>Hello</p>",
        textContent: "Hello",
      });
    expect(sanitized.status).toBe(201);
    expect(sanitized.body.data.draft.htmlContent).not.toContain("<script>");
    expect(sanitized.body.data.draft.htmlContent).toContain(
      "{{unsubscribe_url}}",
    );

    const unsupported = await agent
      .post("/api/email/drafts")
      .set("X-CSRF-Token", csrf)
      .send({
        name: "Bad vars",
        subject: "Hi {{evil.exec}}",
        htmlContent:
          '<p>Hello</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p>',
        textContent: "Hello\n\nUnsubscribe: {{unsubscribe_url}}",
      });
    expect(unsupported.status).toBe(400);
  });

  it("queues mock campaign send with eligibility + unsubscribe", async () => {
    const { agent, csrf } = auth(user);
    clearMockSentEmails();

    const listRes = await agent
      .post("/api/email/lists")
      .set("X-CSRF-Token", csrf)
      .send({ name: `SendList ${Date.now()}` });
    const listId = listRes.body.data.list.id as string;

    const subRes = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `sendable_${Date.now()}@example.com`,
        marketingConsent: true,
        listIds: [listId],
      });
    const subId = subRes.body.data.subscriber.id as string;

    const campaignRes = await agent
      .post("/api/email/campaigns")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Campaign ${Date.now()}`,
        subject: "Hello {{subscriber.firstName}}",
        htmlContent:
          '<p>Body</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p>',
        textContent: "Body\n\nUnsubscribe: {{unsubscribe_url}}",
        audience: { listIds: [listId] },
      });
    expect(campaignRes.status).toBe(201);
    const campaignId = campaignRes.body.data.campaign.id as string;

    const estimate = await agent.get(
      `/api/email/campaigns/${campaignId}/audience-estimate`,
    );
    expect(estimate.body.data.estimatedRecipients).toBeGreaterThanOrEqual(1);

    const send = await agent
      .post(`/api/email/campaigns/${campaignId}/send`)
      .set("X-CSRF-Token", csrf)
      .send({});
    expect(send.status).toBe(200);

    await drainJobs(30);

    expect(getMockSentEmails().length).toBeGreaterThanOrEqual(1);

    const delivery = await prisma.emailDelivery.findFirst({
      where: { campaignId, subscriberId: subId },
    });
    expect(delivery).toBeTruthy();

    const unsub = await agent.get(
      `/api/public/email/unsubscribe/${delivery!.unsubscribeToken}`,
    );
    expect(unsub.status).toBe(200);
    const after = await prisma.subscriber.findUnique({ where: { id: subId } });
    expect(after?.status).toBe("UNSUBSCRIBED");
    expect(after?.marketingConsent).toBe(false);

    const analytics = await agent.get(
      `/api/email/analytics/campaigns/${campaignId}`,
    );
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.accepted).toBeGreaterThanOrEqual(1);
    expect(analytics.body.data.limitations.length).toBeGreaterThan(0);
  });

  it("runs AI email assist against test provider with credits", async () => {
    const { agent, csrf } = auth(user);
    const before = await agent.get("/api/credits/balance");
    const bal = before.body.data.balance as number;

    const res = await agent
      .post("/api/email/ai/assist")
      .set("X-CSRF-Token", csrf)
      .send({
        kind: "subject_lines",
        topic: "summer affiliate tips",
      });
    expect(res.status).toBe(200);
    expect(res.body.data.content).toBeTruthy();
    expect(res.body.data.creditCost).toBe(1);

    const after = await agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(bal - 1);
  });
});
