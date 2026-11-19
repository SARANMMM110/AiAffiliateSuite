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
import {
  processAutomationStep,
  processDueAutomationWaits,
} from "./automations.service.js";

describe("email automation reliability", () => {
  const app = buildTestApp();
  let user: Awaited<ReturnType<typeof registerAndLogin>>;

  beforeAll(async () => {
    user = await registerAndLogin(app);
    clearMockSentEmails();
  });

  afterAll(async () => {
    await cleanupUserByEmail(user.email);
  });

  function auth() {
    return { agent: user.agent, csrf: user.csrf ?? "" };
  }

  async function createEligibleSubscriber(suffix: string) {
    const { agent, csrf } = auth();
    const res = await agent
      .post("/api/email/subscribers")
      .set("X-CSRF-Token", csrf)
      .send({
        email: `auto_${suffix}_${Date.now()}@example.com`,
        firstName: "Auto",
        marketingConsent: true,
      });
    expect(res.status).toBe(201);
    return res.body.data.subscriber.id as string;
  }

  it("enrolls once, runs WAIT then SEND, and is idempotent on duplicate enroll", async () => {
    const { agent, csrf } = auth();
    const subId = await createEligibleSubscriber("wait");
    clearMockSentEmails();

    const created = await agent
      .post("/api/email/automations")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Wait Auto ${Date.now()}`,
        triggerType: "manual",
        steps: [
          { order: 0, type: "WAIT", config: { minutes: 0 } },
          {
            order: 1,
            type: "SEND_EMAIL",
            config: {
              subject: "After wait",
              htmlContent:
                '<p>Hi</p><a href="{{unsubscribe_url}}">Unsubscribe</a>',
              textContent: "Hi\nUnsubscribe: {{unsubscribe_url}}",
            },
          },
        ],
      });
    expect(created.status).toBe(201);
    const automationId = created.body.data.automation.id as string;

    await agent
      .post(`/api/email/automations/${automationId}/status`)
      .set("X-CSRF-Token", csrf)
      .send({ status: "ACTIVE" });

    const enroll = await agent
      .post(`/api/email/automations/${automationId}/enroll`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });
    expect(enroll.body.data.enrolled).toBe(1);

    const enrollDup = await agent
      .post(`/api/email/automations/${automationId}/enroll`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });
    expect(enrollDup.body.data.skipped).toBe(1);

    const enrollment = await prisma.automationEnrollment.findFirstOrThrow({
      where: { automationId, subscriberId: subId },
    });

    // Drive WAIT explicitly (survives process restarts via DB state).
    const waitResult = await processAutomationStep(enrollment.id);
    expect(waitResult).toMatchObject({ waiting: true });

    const afterWait = await prisma.automationEnrollment.findUniqueOrThrow({
      where: { id: enrollment.id },
      include: { executions: true },
    });
    expect(afterWait.status).toBe("WAITING");
    expect(afterWait.executions.some((e) => e.stepOrder === 0)).toBe(true);

    // Simulate elapsed wait + worker restart recovery.
    await prisma.automationEnrollment.update({
      where: { id: enrollment.id },
      data: { nextRunAt: new Date(0), status: "ACTIVE" },
    });
    await processDueAutomationWaits();
    await drainJobs(40);

    const deliveries = await prisma.emailDelivery.count({
      where: { automationId, subscriberId: subId },
    });
    expect(deliveries).toBe(1);

    // Idempotent re-drain must not create a second send for the same step.
    await drainJobs(20);
    const deliveriesAgain = await prisma.emailDelivery.count({
      where: { automationId, subscriberId: subId },
    });
    expect(deliveriesAgain).toBe(1);
    expect(getMockSentEmails().length).toBeGreaterThanOrEqual(1);
  });

  it("cancels SEND after consent withdrawn during WAIT", async () => {
    const { agent, csrf } = auth();
    const subId = await createEligibleSubscriber("unsubwait");

    const created = await agent
      .post("/api/email/automations")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Unsub Wait ${Date.now()}`,
        triggerType: "manual",
        steps: [
          { order: 0, type: "WAIT", config: { minutes: 60 } },
          {
            order: 1,
            type: "SEND_EMAIL",
            config: {
              subject: "Should not send",
              htmlContent: '<a href="{{unsubscribe_url}}">u</a>',
              textContent: "u {{unsubscribe_url}}",
            },
          },
        ],
      });
    const automationId = created.body.data.automation.id as string;
    await agent
      .post(`/api/email/automations/${automationId}/status`)
      .set("X-CSRF-Token", csrf)
      .send({ status: "ACTIVE" });
    await agent
      .post(`/api/email/automations/${automationId}/enroll`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });

    await drainJobs(20);

    const enrollment = await prisma.automationEnrollment.findFirstOrThrow({
      where: { automationId, subscriberId: subId },
    });
    expect(enrollment.status).toBe("WAITING");

    await agent
      .post(`/api/email/subscribers/${subId}/consent`)
      .set("X-CSRF-Token", csrf)
      .send({ marketingConsent: false });

    // Force next step as if wait elapsed.
    await prisma.automationEnrollment.update({
      where: { id: enrollment.id },
      data: { nextRunAt: new Date(0), currentStep: 1, status: "ACTIVE" },
    });
    const result = await processAutomationStep(enrollment.id);
    expect(result).toMatchObject({ cancelled: true });

    const deliveries = await prisma.emailDelivery.count({
      where: { automationId, subscriberId: subId },
    });
    expect(deliveries).toBe(0);
  });

  it("evaluates CONDITION true/false branches without SQL", async () => {
    const { agent, csrf } = auth();
    const subId = await createEligibleSubscriber("cond");

    const created = await agent
      .post("/api/email/automations")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `Cond ${Date.now()}`,
        triggerType: "manual",
        steps: [
          {
            order: 0,
            type: "CONDITION",
            config: {
              field: "marketingConsent",
              op: "isTrue",
              nextStepOnTrue: 1,
              nextStepOnFalse: -1,
            },
          },
          { order: 1, type: "ADD_TAG", config: { tagId: "will-skip-if-invalid" } },
        ],
      });
    const automationId = created.body.data.automation.id as string;

    // Create real tag and patch step config — recreate with valid tag.
    const tag = await agent
      .post("/api/email/tags")
      .set("X-CSRF-Token", csrf)
      .send({ name: `cond-tag-${Date.now()}` });
    const tagId = tag.body.data.tag.id as string;

    await prisma.automationStep.deleteMany({ where: { automationId } });
    await prisma.automationStep.createMany({
      data: [
        {
          automationId,
          order: 0,
          type: "CONDITION",
          config: {
            field: "marketingConsent",
            op: "isTrue",
            nextStepOnTrue: 1,
            nextStepOnFalse: -1,
          },
        },
        {
          automationId,
          order: 1,
          type: "ADD_TAG",
          config: { tagId },
        },
      ],
    });

    await agent
      .post(`/api/email/automations/${automationId}/status`)
      .set("X-CSRF-Token", csrf)
      .send({ status: "ACTIVE" });
    await agent
      .post(`/api/email/automations/${automationId}/enroll`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });

    await drainJobs(30);

    const tagged = await prisma.subscriberTag.findFirst({
      where: { subscriberId: subId, tagId },
    });
    expect(tagged).toBeTruthy();

    // False branch cancels
    const sub2 = await createEligibleSubscriber("condfalse");
    await agent
      .post(`/api/email/subscribers/${sub2}/consent`)
      .set("X-CSRF-Token", csrf)
      .send({ marketingConsent: false });

    await agent
      .post(`/api/email/automations/${automationId}/enroll`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [sub2] });
    await drainJobs(20);

    const en2 = await prisma.automationEnrollment.findFirst({
      where: { automationId, subscriberId: sub2 },
    });
    expect(en2?.status).toBe("CANCELLED");
  });

  it("rejects invalid wait durations at execution", async () => {
    const { agent, csrf } = auth();
    const subId = await createEligibleSubscriber("badwait");
    const created = await agent
      .post("/api/email/automations")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `BadWait ${Date.now()}`,
        triggerType: "manual",
        steps: [{ order: 0, type: "WAIT", config: { hours: -1 } }],
      });
    const automationId = created.body.data.automation.id as string;
    await agent
      .post(`/api/email/automations/${automationId}/status`)
      .set("X-CSRF-Token", csrf)
      .send({ status: "ACTIVE" });
    await agent
      .post(`/api/email/automations/${automationId}/enroll`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });

    await drainJobs(10);
    const enrollment = await prisma.automationEnrollment.findFirstOrThrow({
      where: { automationId, subscriberId: subId },
    });
    await expect(processAutomationStep(enrollment.id)).rejects.toThrow(
      /Invalid wait duration/,
    );
  });

  it("list_join trigger enrolls when member added", async () => {
    const { agent, csrf } = auth();
    const list = await agent
      .post("/api/email/lists")
      .set("X-CSRF-Token", csrf)
      .send({ name: `JoinList ${Date.now()}` });
    const listId = list.body.data.list.id as string;
    const subId = await createEligibleSubscriber("listjoin");

    const created = await agent
      .post("/api/email/automations")
      .set("X-CSRF-Token", csrf)
      .send({
        name: `ListJoin ${Date.now()}`,
        triggerType: "list_join",
        triggerConfig: { listId },
        steps: [{ order: 0, type: "WAIT", config: { minutes: 0 } }],
      });
    const automationId = created.body.data.automation.id as string;
    await agent
      .post(`/api/email/automations/${automationId}/status`)
      .set("X-CSRF-Token", csrf)
      .send({ status: "ACTIVE" });

    await agent
      .post(`/api/email/lists/${listId}/members`)
      .set("X-CSRF-Token", csrf)
      .send({ subscriberIds: [subId] });

    const enrollment = await prisma.automationEnrollment.findFirst({
      where: { automationId, subscriberId: subId },
    });
    expect(enrollment).toBeTruthy();
  });
});
