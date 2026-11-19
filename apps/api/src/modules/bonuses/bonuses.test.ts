import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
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

type Session = Awaited<ReturnType<typeof registerAndLogin>>;

async function setup(app: ReturnType<typeof buildTestApp>) {
  const s = await registerAndLogin(app);
  emails.push(s.email);
  const me = await prisma.user.findUniqueOrThrow({ where: { email: s.email } });
  return { ...s, userId: me.id };
}

function post(s: Session, url: string, body: unknown = {}) {
  return s.agent
    .post(url)
    .set("X-CSRF-Token", s.csrf ?? "")
    .send(body as object);
}
function patch(s: Session, url: string, body: unknown) {
  return s.agent
    .patch(url)
    .set("X-CSRF-Token", s.csrf ?? "")
    .send(body as object);
}
function put(s: Session, url: string, body: unknown) {
  return s.agent
    .put(url)
    .set("X-CSRF-Token", s.csrf ?? "")
    .send(body as object);
}
function del(s: Session, url: string) {
  return s.agent.delete(url).set("X-CSRF-Token", s.csrf ?? "");
}

describe("bonuses API", () => {
  const app = buildTestApp();

  it("supports create, edit, list, stats and delete", async () => {
    const owner = await setup(app);

    const created = await post(owner, "/api/bonuses", {
      name: "Checklist Pack",
      bonusValue: 47.5,
      bonusType: "CHECKLIST",
      benefits: ["Fast", "Easy"],
    });
    expect(created.status).toBe(201);
    const bonus = created.body.data.bonus;
    expect(bonus.status).toBe("DRAFT");
    expect(bonus.bonusValue).toBe(47.5);
    expect(bonus.originalValue).toBeNull();
    expect(bonus.benefits).toEqual(["Fast", "Easy"]);

    const edited = await patch(owner, `/api/bonuses/${bonus.id}`, {
      name: "Checklist Pack v2",
      bonusValue: 60,
    });
    expect(edited.status).toBe(200);
    expect(edited.body.data.bonus.name).toBe("Checklist Pack v2");
    expect(edited.body.data.bonus.bonusValue).toBe(60);

    const listed = await owner.agent.get(
      "/api/bonuses?q=checklist&bonusType=CHECKLIST&sort=name&order=asc&pageSize=5",
    );
    expect(listed.status).toBe(200);
    expect(listed.body.data.items).toHaveLength(1);
    expect(listed.body.meta.total).toBe(1);

    const none = await owner.agent.get("/api/bonuses?status=PUBLISHED");
    expect(none.body.data.items).toHaveLength(0);

    const stats = await owner.agent.get("/api/bonuses/stats");
    expect(stats.body.data.stats).toMatchObject({
      total: 1,
      published: 0,
      draft: 1,
      attachedToCampaigns: 0,
    });

    const removed = await del(owner, `/api/bonuses/${bonus.id}`);
    expect(removed.status).toBe(200);
    const gone = await owner.agent.get(`/api/bonuses/${bonus.id}`);
    expect(gone.status).toBe(404);
  });

  it("rejects invalid URLs", async () => {
    const owner = await setup(app);

    const badExternal = await post(owner, "/api/bonuses", {
      name: "Bad",
      externalUrl: "not a url",
    });
    expect(badExternal.status).toBe(400);

    const badScheme = await post(owner, "/api/bonuses", {
      name: "Bad",
      externalUrl: "javascript:alert(1)",
    });
    expect(badScheme.status).toBe(400);

    const badResource = await post(owner, "/api/bonuses", {
      name: "Bad",
      resources: [{ title: "r", externalUrl: "nope" }],
    });
    expect(badResource.status).toBe(400);

    const good = await post(owner, "/api/bonuses", {
      name: "Good",
      externalUrl: "https://example.com/bonus",
    });
    expect(good.status).toBe(201);

    const badUpdate = await patch(
      owner,
      `/api/bonuses/${good.body.data.bonus.id}`,
      { externalUrl: "ftp://example.com/x" },
    );
    expect(badUpdate.status).toBe(400);
  });

  it("publishes with slug, exposes public view only when published", async () => {
    const owner = await setup(app);
    const created = await post(owner, "/api/bonuses", {
      name: "Public Bonus!",
      shortDescription: "Hello",
      resources: [
        {
          title: "Secret file",
          fileUrl: "/uploads/secret.pdf",
          externalUrl: "https://example.com/private",
        },
      ],
    });
    const id = created.body.data.bonus.id as string;
    expect(created.body.data.bonus.slug).toBeNull();

    const published = await post(owner, `/api/bonuses/${id}/publish`);
    expect(published.status).toBe(200);
    const slug = published.body.data.bonus.slug as string;
    expect(slug).toMatch(/^public-bonus-[0-9a-f]{6}$/);
    expect(published.body.data.bonus.status).toBe("PUBLISHED");

    // no auth: plain supertest request, no cookies
    const anon = await request(app).get(
      `/api/public/bonuses/${slug}`,
    );
    expect(anon.status).toBe(200);
    expect(anon.body.data.bonus.name).toBe("Public Bonus!");
    expect(anon.body.data.bonus.userId).toBeUndefined();
    expect(anon.body.data.bonus.resources[0].fileUrl).toBeUndefined();

    const anonAlt = await request(app).get(
      `/api/bonuses/public/${slug}`,
    );
    expect(anonAlt.status).toBe(200);

    // republish keeps slug
    const again = await post(owner, `/api/bonuses/${id}/publish`);
    expect(again.body.data.bonus.slug).toBe(slug);

    const unpublished = await post(owner, `/api/bonuses/${id}/unpublish`);
    expect(unpublished.body.data.bonus.status).toBe("DRAFT");
    const hidden = await request(app).get(
      `/api/public/bonuses/${slug}`,
    );
    expect(hidden.status).toBe(404);

    await post(owner, `/api/bonuses/${id}/publish`);
    const archived = await post(owner, `/api/bonuses/${id}/archive`);
    expect(archived.body.data.bonus.status).toBe("ARCHIVED");
    const hiddenArchived = await request(app).get(
      `/api/public/bonuses/${slug}`,
    );
    expect(hiddenArchived.status).toBe(404);

    // private routes require auth
    const unauth = await request(app).get(
      "/api/bonuses",
    );
    expect(unauth.status).toBe(401);
  });

  it("publishes via PATCH status and generates slug", async () => {
    const owner = await setup(app);
    const created = await post(owner, "/api/bonuses", { name: "Patch Pub" });
    const res = await patch(owner, `/api/bonuses/${created.body.data.bonus.id}`, {
      status: "PUBLISHED",
    });
    expect(res.status).toBe(200);
    expect(res.body.data.bonus.slug).toMatch(/^patch-pub-/);
  });

  it("duplicates a bonus as a draft with resources and no slug", async () => {
    const owner = await setup(app);
    const created = await post(owner, "/api/bonuses", {
      name: "Original",
      bonusValue: 10,
      resources: [{ title: "A" }, { title: "B" }],
    });
    const id = created.body.data.bonus.id as string;
    await post(owner, `/api/bonuses/${id}/publish`);

    const dup = await post(owner, `/api/bonuses/${id}/duplicate`);
    expect(dup.status).toBe(201);
    const copy = dup.body.data.bonus;
    expect(copy.id).not.toBe(id);
    expect(copy.name).toBe("Original (Copy)");
    expect(copy.status).toBe("DRAFT");
    expect(copy.slug).toBeNull();
    expect(copy.bonusValue).toBe(10);
    expect(copy.resources.map((r: { title: string }) => r.title)).toEqual([
      "A",
      "B",
    ]);
    expect(copy.resources[0].id).not.toBe(
      created.body.data.bonus.resources[0].id,
    );
  });

  it("replaces resources on update", async () => {
    const owner = await setup(app);
    const created = await post(owner, "/api/bonuses", {
      name: "With resources",
      resources: [{ title: "One" }, { title: "Two" }, { title: "Three" }],
    });
    const id = created.body.data.bonus.id as string;
    expect(created.body.data.bonus.resources).toHaveLength(3);

    const replaced = await patch(owner, `/api/bonuses/${id}`, {
      resources: [
        { title: "Only", externalUrl: "https://example.com/r", sortOrder: 0 },
      ],
    });
    expect(replaced.status).toBe(200);
    expect(replaced.body.data.bonus.resources).toHaveLength(1);
    expect(replaced.body.data.bonus.resources[0].title).toBe("Only");
    expect(await prisma.bonusResource.count({ where: { bonusId: id } })).toBe(1);

    // omitting resources leaves them untouched
    const untouched = await patch(owner, `/api/bonuses/${id}`, { name: "Renamed" });
    expect(untouched.body.data.bonus.resources).toHaveLength(1);

    const cleared = await patch(owner, `/api/bonuses/${id}`, { resources: [] });
    expect(cleared.body.data.bonus.resources).toHaveLength(0);
  });

  it("creates bundles, orders bonuses and reports value breakdown", async () => {
    const owner = await setup(app);
    const ids: string[] = [];
    for (const [name, value] of [
      ["B1", 10],
      ["B2", 20.25],
      ["B3", null],
    ] as const) {
      const r = await post(owner, "/api/bonuses", { name, bonusValue: value });
      ids.push(r.body.data.bonus.id);
    }

    const created = await post(owner, "/api/bonuses/bundles", {
      name: "Mega Bundle",
      displayedValue: 997,
      bonusIds: [ids[1]!, ids[0]!],
    });
    expect(created.status).toBe(201);
    const bundle = created.body.data.bundle;
    expect(bundle.items.map((i: { bonusId: string }) => i.bonusId)).toEqual([
      ids[1],
      ids[0],
    ]);
    expect(bundle.valueBreakdown).toEqual({
      sumOfBonusValues: 30.25,
      displayedValue: 997,
    });

    const reordered = await post(
      owner,
      `/api/bonuses/bundles/${bundle.id}/reorder`,
      { bonusIds: [ids[0]!, ids[1]!] },
    );
    expect(reordered.status).toBe(200);
    expect(
      reordered.body.data.bundle.items.map((i: { bonusId: string }) => i.bonusId),
    ).toEqual([ids[0], ids[1]]);

    const badReorder = await post(
      owner,
      `/api/bonuses/bundles/${bundle.id}/reorder`,
      { bonusIds: [ids[0]!] },
    );
    expect(badReorder.status).toBe(400);

    const set = await put(owner, `/api/bonuses/bundles/${bundle.id}/bonuses`, {
      bonusIds: [ids[2]!, ids[1]!, ids[0]!],
    });
    expect(set.status).toBe(200);
    expect(set.body.data.bundle.bonusCount).toBe(3);
    expect(set.body.data.bundle.items[0].bonusId).toBe(ids[2]);
    expect(set.body.data.bundle.valueBreakdown.sumOfBonusValues).toBe(30.25);

    const updated = await patch(owner, `/api/bonuses/bundles/${bundle.id}`, {
      displayedValue: 500,
    });
    expect(updated.body.data.bundle.valueBreakdown.displayedValue).toBe(500);
    expect(updated.body.data.bundle.items).toHaveLength(3);

    const pub = await post(owner, `/api/bonuses/bundles/${bundle.id}/publish`);
    expect(pub.body.data.bundle.status).toBe("PUBLISHED");
    const arch = await post(owner, `/api/bonuses/bundles/${bundle.id}/archive`);
    expect(arch.body.data.bundle.status).toBe("ARCHIVED");

    const list = await owner.agent.get("/api/bonuses/bundles");
    expect(list.body.data.items).toHaveLength(1);

    const removed = await del(owner, `/api/bonuses/bundles/${bundle.id}`);
    expect(removed.status).toBe(200);
    // bonuses survive bundle deletion
    expect(await prisma.bonus.count({ where: { userId: owner.userId } })).toBe(3);
  });

  it("attaches and detaches campaigns without duplicating the bonus", async () => {
    const owner = await setup(app);
    const campaign = await prisma.campaign.create({
      data: { userId: owner.userId, name: "Launch" },
    });
    const created = await post(owner, "/api/bonuses", { name: "Attachable" });
    const id = created.body.data.bonus.id as string;

    const attached = await post(owner, `/api/bonuses/${id}/campaigns`, {
      campaignIds: [campaign.id],
    });
    expect(attached.status).toBe(200);
    expect(attached.body.data.bonus.campaigns).toEqual([
      { id: campaign.id, name: "Launch", status: "DRAFT" },
    ]);
    expect(await prisma.bonus.count({ where: { userId: owner.userId } })).toBe(1);

    // idempotent
    const again = await post(owner, `/api/bonuses/${id}/campaigns`, {
      campaignIds: [campaign.id],
    });
    expect(again.status).toBe(200);
    expect(again.body.data.bonus.campaigns).toHaveLength(1);

    const stats = await owner.agent.get("/api/bonuses/stats");
    expect(stats.body.data.stats.attachedToCampaigns).toBe(1);

    const byCampaign = await owner.agent.get(
      `/api/bonuses?campaignId=${campaign.id}`,
    );
    expect(byCampaign.body.data.items).toHaveLength(1);

    const detached = await del(
      owner,
      `/api/bonuses/${id}/campaigns/${campaign.id}`,
    );
    expect(detached.status).toBe(200);
    expect(detached.body.data.bonus.campaigns).toHaveLength(0);

    await post(owner, `/api/bonuses/${id}/campaigns`, {
      campaignIds: [campaign.id],
    });
    const detached2 = await post(owner, `/api/bonuses/${id}/campaigns/detach`, {
      campaignIds: [campaign.id],
    });
    expect(detached2.body.data.bonus.campaigns).toHaveLength(0);
  });

  it("blocks cross-user access (IDOR)", async () => {
    const owner = await setup(app);
    const other = await setup(app);

    const bonus = await post(owner, "/api/bonuses", { name: "Mine" });
    const bonusId = bonus.body.data.bonus.id as string;
    const otherBonus = await post(other, "/api/bonuses", { name: "Theirs" });
    const otherBonusId = otherBonus.body.data.bonus.id as string;
    const ownerCampaign = await prisma.campaign.create({
      data: { userId: owner.userId, name: "Owner campaign" },
    });
    const otherCampaign = await prisma.campaign.create({
      data: { userId: other.userId, name: "Other campaign" },
    });
    const bundle = await post(owner, "/api/bonuses/bundles", { name: "Mine" });
    const bundleId = bundle.body.data.bundle.id as string;

    expect((await other.agent.get(`/api/bonuses/${bonusId}`)).status).toBe(403);
    expect(
      (await patch(other, `/api/bonuses/${bonusId}`, { name: "Hacked" })).status,
    ).toBe(403);
    expect((await del(other, `/api/bonuses/${bonusId}`)).status).toBe(403);
    expect((await post(other, `/api/bonuses/${bonusId}/duplicate`)).status).toBe(
      403,
    );
    expect((await post(other, `/api/bonuses/${bonusId}/publish`)).status).toBe(
      403,
    );
    expect((await post(other, `/api/bonuses/${bonusId}/archive`)).status).toBe(
      403,
    );
    expect(
      (
        await post(other, `/api/bonuses/${bonusId}/campaigns`, {
          campaignIds: [otherCampaign.id],
        })
      ).status,
    ).toBe(403);

    // own bonus + someone else's campaign
    expect(
      (
        await post(owner, `/api/bonuses/${bonusId}/campaigns`, {
          campaignIds: [otherCampaign.id],
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await post(owner, `/api/bonuses/${bonusId}/campaigns`, {
          campaignIds: [ownerCampaign.id, "00000000-0000-4000-8000-000000000000"],
        })
      ).status,
    ).toBe(404);

    // bundles
    expect(
      (await other.agent.get(`/api/bonuses/bundles/${bundleId}`)).status,
    ).toBe(403);
    expect(
      (await patch(other, `/api/bonuses/bundles/${bundleId}`, { name: "x" }))
        .status,
    ).toBe(403);
    expect((await del(other, `/api/bonuses/bundles/${bundleId}`)).status).toBe(
      403,
    );
    expect(
      (
        await put(other, `/api/bonuses/bundles/${bundleId}/bonuses`, {
          bonusIds: [otherBonusId],
        })
      ).status,
    ).toBe(403);
    // own bundle with someone else's bonus
    expect(
      (
        await put(owner, `/api/bonuses/bundles/${bundleId}/bonuses`, {
          bonusIds: [otherBonusId],
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await post(owner, "/api/bonuses/bundles", {
          name: "Sneaky",
          bonusIds: [otherBonusId],
        })
      ).status,
    ).toBe(403);

    // lists are scoped to the caller
    const ownerList = await owner.agent.get("/api/bonuses");
    expect(
      ownerList.body.data.items.map((b: { id: string }) => b.id),
    ).toEqual([bonusId]);

    // data untouched
    const still = await owner.agent.get(`/api/bonuses/${bonusId}`);
    expect(still.body.data.bonus.name).toBe("Mine");
    expect(still.body.data.bonus.campaigns).toHaveLength(0);
  });
});
