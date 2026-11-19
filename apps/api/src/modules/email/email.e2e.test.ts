import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { drainJobs } from "../../services/jobs/worker.js";
import {
  clearMockSentEmails,
  getMockSentEmails,
} from "../../services/email/mock.delivery.provider.js";
import { prisma } from "../../database/prisma.js";
import { env, resetEnvCache } from "../../config/env.js";

describe("email marketing end-to-end (mock)", () => {
  const app = buildTestApp();
  let user: Awaited<ReturnType<typeof registerAndLogin>>;
  let other: Awaited<ReturnType<typeof registerAndLogin>>;

  beforeAll(async () => {
    process.env.EMAIL_WEBHOOK_SECRET = "test-webhook-secret";
    resetEnvCache();
    env();
    user = await registerAndLogin(app);
    other = await registerAndLogin(app);
    clearMockSentEmails();
  });

  afterAll(async () => {
    await cleanupUserByEmail(user.email);
    await cleanupUserByEmail(other.email);
    delete process.env.EMAIL_WEBHOOK_SECRET;
    resetEnvCache();
  });

  function auth(u: typeof user) {
    return { agent: u.agent, csrf: u.csrf ?? "" };
  }

  it("runs subscriber→consent→list→tag→segment→campaign→mock delivery→analytics→unsubscribe", async () => {
    const { agent, csrf } = auth(user);
    clearMockSentEmails();

    const list = await agent
      .post("/api/email/lists")
      .set("X-CSRF-Token", csrf)
      .send({ name: `E2E List ${Date.now()}` });
    expect(list.status).toBe(201);
    const listId = list.body.data.list.id as string;

    const tag = await agent
      .post("/api/email/tags")
      .set("X-CSRF-Token", csrf)
      .send({ name: `e2e-${Date.now()}` });
    const tagId = tag.body.data.tag.id as string;

    const sub = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `E2E.User+test_${Date.now()}@Example.COM`,
        firstName: "E2E",
        marketingConsent: true,
        listIds: [listId],
        tagIds: [tagId],
      });
    expect(sub.status).toBe(201);
    expect(sub.body.data.subscriber.emailNormalized).toMatch(/^e2e\.user\+test_/);
    const subId = sub.body.data.subscriber.id as string;

    const dup = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({ email: sub.body.data.subscriber.email });
    expect(dup.status).toBe(409);

    const denied = await auth(other)
      .agent.get(`/api/email/subscribers/${subId}`)
      .set("X-CSRF-Token", auth(other).csrf);
    expect(denied.status).toBe(404);

    const segment = await agent
      .post("/api/email/segments")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `E2E Seg ${Date.now()}`,
        definition: {
          combinator: "and",
          conditions: [
            { field: "listId", op: "in", value: [listId] },
            { field: "tagId", op: "in", value: [tagId] },
            { field: "status", op: "eq", value: "ACTIVE" },
          ],
        },
      });
    expect(segment.status).toBe(201);

    const preview = await agent
      .get(`/api/email/segments/${segment.body.data.segment.id}/preview`);
    expect(preview.body.data.total).toBeGreaterThanOrEqual(1);

    const template = await agent
      .post("/api/email/templates")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `E2E Tpl ${Date.now()}`,
        subject: "Hi {{subscriber.firstName}}",
        htmlContent:
          '<p>Hello {{subscriber.firstName}}</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p>',
        textContent: "Hello {{subscriber.firstName}}\n\nUnsubscribe: {{unsubscribe_url}}",
      });
    expect(template.status).toBe(201);

    const campaign = await agent
      .post("/api/email/campaigns")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `E2E Campaign ${Date.now()}`,
        subject: template.body.data.template.subject,
        htmlContent: template.body.data.template.htmlContent,
        textContent: template.body.data.template.textContent,
        audience: {
          listIds: [listId],
          segmentIds: [segment.body.data.segment.id],
          tagIds: [tagId],
        },
      });
    expect(campaign.status).toBe(201);
    const campaignId = campaign.body.data.campaign.id as string;

    const estimate = await agent.get(
      `/api/email/campaigns/${campaignId}/audience-estimate`,
    );
    expect(estimate.body.data.estimatedRecipients).toBe(1);
    expect(estimate.body.data.totalMatching).toBe(1);

    const send = await agent
      .post(`/api/email/campaigns/${campaignId}/send`)
      .set("X-CSRF-Token", csrf)
      .send({});
    expect(send.status).toBe(200);

    // Drain until idle — prior suites may leave other queued jobs.
    for (let i = 0; i < 5; i += 1) {
      const n = await drainJobs(50);
      if (n === 0) break;
    }

    const delivery = await prisma.emailDelivery.findFirst({
      where: { campaignId, subscriberId: subId },
    });
    expect(delivery).toBeTruthy();
    expect(delivery?.status).toBe("DELIVERED");
    expect(delivery?.providerKey).toBe("mock");
    expect(getMockSentEmails().length).toBeGreaterThanOrEqual(1);

    // Queued status must not skip provider — delivered only after mock accept.
    const accepted = await prisma.emailEvent.count({
      where: { deliveryId: delivery!.id, type: "ACCEPTED" },
    });
    const delivered = await prisma.emailEvent.count({
      where: { deliveryId: delivery!.id, type: "DELIVERED" },
    });
    expect(accepted).toBeGreaterThanOrEqual(1);
    expect(delivered).toBeGreaterThanOrEqual(1);

    const analytics = await agent.get(
      `/api/email/analytics/campaigns/${campaignId}`,
    );
    expect(analytics.body.data.uniqueDelivered).toBeGreaterThanOrEqual(1);
    expect(analytics.body.data.rates.deliveryRate).not.toBeNull();

    const unsub = await agent.post(
      `/api/public/email/unsubscribe/${delivery!.unsubscribeToken}`,
    );
    expect(unsub.status).toBe(200);
    const again = await agent.post(
      `/api/public/email/unsubscribe/${delivery!.unsubscribeToken}`,
    );
    expect(again.status).toBe(200);
    expect(again.body.data.already).toBe(true);

    const after = await prisma.subscriber.findUnique({ where: { id: subId } });
    expect(after?.marketingConsent).toBe(false);
    expect(after?.status).toBe("UNSUBSCRIBED");
  });

  it("blocks marketing send when consent withdrawn after queue", async () => {
    const { agent, csrf } = auth(user);
    clearMockSentEmails();

    const sub = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `withdraw_${Date.now()}@example.com`,
        marketingConsent: true,
      });
    const subId = sub.body.data.subscriber.id as string;

    const campaign = await agent
      .post("/api/email/campaigns")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Withdraw ${Date.now()}`,
        subject: "Hi",
        htmlContent: '<p>x</p><a href="{{unsubscribe_url}}">u</a>',
        textContent: "x\n\nUnsubscribe: {{unsubscribe_url}}",
        audience: { subscriberIds: [subId] },
      });
    const campaignId = campaign.body.data.campaign.id as string;

    // Manually queue a delivery then withdraw consent before worker runs.
    const { queueMarketingSend } = await import("./delivery.service.js");
    const ownerId = user.res.body.data.user.id as string;
    const delivery = await queueMarketingSend({
      userId: ownerId,
      subscriberId: subId,
      campaignId,
      subject: "Hi",
      htmlContent: '<p>x</p><a href="{{unsubscribe_url}}">u</a>',
      textContent: "x\nUnsubscribe: {{unsubscribe_url}}",
      idempotencyKey: `withdraw-test:${subId}`,
    });

    await agent
      .post(`/api/email/subscribers/${subId}/consent`)
      .set("X-CSRF-Token", csrf)
      .send({ marketingConsent: false });

    await drainJobs(20);

    const updated = await prisma.emailDelivery.findUnique({
      where: { id: delivery.id },
    });
    expect(updated?.status).toBe("CANCELLED");
    expect(updated?.lastError).toMatch(/Suppressed|unsubscribed/i);
  });

  it("rejects unauthenticated webhooks and accepts signed duplicates once", async () => {
    const { agent, csrf } = auth(user);
    const sub = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `hook_${Date.now()}@example.com`,
        marketingConsent: true,
      });
    const ownerId = user.res.body.data.user.id as string;
    const { queueMarketingSend } = await import("./delivery.service.js");
    const delivery = await queueMarketingSend({
      userId: ownerId,
      subscriberId: sub.body.data.subscriber.id,
      subject: "Hook",
      htmlContent: '<a href="{{unsubscribe_url}}">u</a>',
      textContent: "u {{unsubscribe_url}}",
      idempotencyKey: `hook:${Date.now()}`,
    });
    await drainJobs(10);
    const ready = await prisma.emailDelivery.findUnique({
      where: { id: delivery.id },
    });

    const noSecret = await agent.post("/api/public/email/webhooks/provider").send({
      providerEventId: `evt-${Date.now()}`,
      providerMessageId: ready?.providerMessageId,
      type: "OPENED",
    });
    expect(noSecret.status).toBe(400);

    const bad = await agent
      .post("/api/public/email/webhooks/provider")
      .set("x-email-webhook-secret", "wrong")
      .send({
        providerEventId: `evt-bad-${Date.now()}`,
        providerMessageId: ready?.providerMessageId,
        type: "OPENED",
      });
    expect(bad.status).toBe(400);

    const eventId = `evt-ok-${Date.now()}`;
    const ok = await agent
      .post("/api/public/email/webhooks/provider")
      .set("x-email-webhook-secret", "test-webhook-secret")
      .send({
        providerEventId: eventId,
        providerMessageId: ready?.providerMessageId,
        type: "OPENED",
      });
    expect(ok.status).toBe(200);

    const dup = await agent
      .post("/api/public/email/webhooks/provider")
      .set("x-email-webhook-secret", "test-webhook-secret")
      .send({
        providerEventId: eventId,
        providerMessageId: ready?.providerMessageId,
        type: "OPENED",
      });
    expect(dup.body.data.duplicate).toBe(true);
  });

  it("rejects open-redirect click tracking", async () => {
    const { agent } = auth(user);
    const bad = await agent.get(
      "/api/public/email/t/click/not-a-real-token?u=javascript:alert(1)",
    );
    expect([400, 404]).toContain(bad.status);

    const evil = await agent.get(
      "/api/public/email/t/click/not-a-real-token?u=https://evil.example/phish",
    );
    // token invalid → 404 before redirect
    expect(evil.status).toBe(404);
  });

  it("sets Referrer-Policy on unsubscribe HTML and strips script from preview", async () => {
    const { agent, csrf } = auth(user);
    const sub = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `refpol_${Date.now()}@example.com`,
        marketingConsent: true,
      });
    const subId = sub.body.data.subscriber.id as string;

    const campaign = await agent
      .post("/api/email/campaigns")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Ref ${Date.now()}`,
        subject: "Hi",
        htmlContent: '<p>x</p><a href="{{unsubscribe_url}}">u</a>',
        textContent: "x\nUnsubscribe: {{unsubscribe_url}}",
        audience: { subscriberIds: [subId] },
      });
    const campaignId = campaign.body.data.campaign.id as string;
    await agent
      .post(`/api/email/campaigns/${campaignId}/send`)
      .set("X-CSRF-Token", csrf)
      .send({});

    const { drainJobs } = await import("../../services/jobs/worker.js");
    for (let i = 0; i < 12; i++) {
      const n = await drainJobs(40);
      if (n === 0) break;
    }

    const deliveries = await agent.get(
      `/api/email/campaigns/${campaignId}/deliveries`,
    );
    expect(deliveries.status).toBe(200);
    const token = deliveries.body.data.items[0]?.unsubscribeToken as string;
    expect(token).toBeTruthy();

    const html = await agent
      .get(`/api/public/email/unsubscribe/${token}`)
      .set("Accept", "text/html");
    expect(html.status).toBe(200);
    expect(html.headers["referrer-policy"]).toMatch(/no-referrer/i);
    expect(html.text).toContain("unsubscribe-confirmed");
    expect(html.text).not.toContain(token);

    const preview = await agent
      .post("/api/email/preview")
      .set("X-CSRF-Token", csrf)
      .send({
        subject: "XSS",
        htmlContent:
          '<p onclick="alert(1)">Hi</p><script>alert(1)</script><a href="{{unsubscribe_url}}">u</a>',
        textContent: "Hi\nUnsubscribe: {{unsubscribe_url}}",
      });
    expect(preview.status).toBe(200);
    expect(preview.body.data.html).not.toMatch(/<script/i);
    expect(preview.body.data.html).not.toMatch(/onclick=/i);
  });
});
