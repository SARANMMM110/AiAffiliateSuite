import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { prisma } from "../../database/prisma.js";

describe("campaign studio", () => {
  const app = buildTestApp();
  let user: Awaited<ReturnType<typeof registerAndLogin>>;
  let other: Awaited<ReturnType<typeof registerAndLogin>>;
  let userId: string;
  let otherId: string;

  const suffix = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;

  function post(who: typeof user, path: string, body: unknown = {}) {
    return who.agent
      .post(`/api/campaigns${path}`)
      .set("X-CSRF-Token", who.csrf ?? "")
      .send(body as object);
  }
  function patch(who: typeof user, path: string, body: unknown) {
    return who.agent
      .patch(`/api/campaigns${path}`)
      .set("X-CSRF-Token", who.csrf ?? "")
      .send(body as object);
  }
  function del(who: typeof user, path: string) {
    return who.agent
      .delete(`/api/campaigns${path}`)
      .set("X-CSRF-Token", who.csrf ?? "");
  }
  function get(who: typeof user, path: string) {
    return who.agent.get(`/api/campaigns${path}`);
  }
  async function newCampaign(who: typeof user, body: Record<string, unknown> = {}) {
    const res = await post(who, "", { name: `Camp ${suffix}`, ...body });
    expect(res.status).toBe(201);
    return res.body.data.campaign as { id: string; [k: string]: unknown };
  }

  beforeAll(async () => {
    user = await registerAndLogin(app);
    other = await registerAndLogin(app);
    userId = (await prisma.user.findUniqueOrThrow({ where: { email: user.email } })).id;
    otherId = (await prisma.user.findUniqueOrThrow({ where: { email: other.email } })).id;
  });

  afterAll(async () => {
    await prisma.bonus.deleteMany({ where: { userId: { in: [userId, otherId] } } });
    await prisma.bonusBundle.deleteMany({ where: { userId: { in: [userId, otherId] } } });
    await prisma.thumbnail.deleteMany({ where: { userId: { in: [userId, otherId] } } });
    await cleanupUserByEmail(user.email);
    await cleanupUserByEmail(other.email);
  });

  // -------------------------------------------------------------------------
  describe("CRUD", () => {
    it("requires authentication", async () => {
      const { default: request } = await import("supertest");
      const res = await request(app).get("/api/campaigns");
      expect(res.status).toBe(401);
    });

    it("creates, reads, updates and deletes a campaign", async () => {
      const created = await post(user, "", {
        name: `CRUD ${suffix}`,
        productName: "Widget",
        affiliateUrl: "https://vendor.example.com/?aff=1",
        trafficSources: ["youtube", "email", "youtube"],
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-02-01T00:00:00.000Z",
      });
      expect(created.status).toBe(201);
      const c = created.body.data.campaign;
      expect(c.status).toBe("DRAFT");
      expect(c.trafficSources).toEqual(["youtube", "email"]);
      expect(c.productName).toBe("Widget");

      const fetched = await get(user, `/${c.id}`);
      expect(fetched.status).toBe(200);
      expect(fetched.body.data.campaign.name).toBe(`CRUD ${suffix}`);

      const updated = await patch(user, `/${c.id}`, {
        name: `CRUD renamed ${suffix}`,
        trackingUrl: "https://track.example.com/x",
        affiliateUrl: "",
      });
      expect(updated.status).toBe(200);
      expect(updated.body.data.campaign.name).toBe(`CRUD renamed ${suffix}`);
      expect(updated.body.data.campaign.affiliateUrl).toBeNull();
      expect(updated.body.data.campaign.trackingUrl).toBe("https://track.example.com/x");

      const removed = await del(user, `/${c.id}`);
      expect(removed.status).toBe(200);
      expect((await get(user, `/${c.id}`)).status).toBe(404);
      expect(await prisma.campaign.count({ where: { id: c.id } })).toBe(0);
    });

    it("returns 404 for malformed ids and rejects invalid date ranges", async () => {
      expect((await get(user, "/not-a-uuid")).status).toBe(404);
      const bad = await post(user, "", {
        name: "Bad dates",
        startDate: "2026-03-01T00:00:00.000Z",
        endDate: "2026-02-01T00:00:00.000Z",
      });
      expect(bad.status).toBe(400);
    });

    it("rejects creation as PAUSED/COMPLETED/ARCHIVED and foreign projects", async () => {
      expect((await post(user, "", { name: "x", status: "ARCHIVED" })).status).toBe(400);
      const project = await prisma.project.create({
        data: { userId: otherId, name: `P ${suffix}` },
      });
      const res = await post(user, "", { name: "x", projectId: project.id });
      expect(res.status).toBe(404);
    });

    it("lists with search, status filter, sort and pagination", async () => {
      const tag = `lst${suffix.replace(/_/g, "")}`;
      const a = await newCampaign(user, { name: `${tag} Alpha`, productName: "Zeta" });
      await newCampaign(user, { name: `${tag} Beta` });
      await newCampaign(user, { name: `${tag} Gamma` });
      await post(user, `/${a.id}/status`, { status: "ACTIVE" });

      const search = await get(user, `?q=${tag}&sort=name&order=asc&pageSize=2`);
      expect(search.status).toBe(200);
      expect(search.body.data.items.map((i: { name: string }) => i.name)).toEqual([
        `${tag} Alpha`,
        `${tag} Beta`,
      ]);
      expect(search.body.meta).toMatchObject({ page: 1, pageSize: 2, total: 3, totalPages: 2 });

      const page2 = await get(user, `?q=${tag}&sort=name&order=asc&pageSize=2&page=2`);
      expect(page2.body.data.items).toHaveLength(1);

      const active = await get(user, `?q=${tag}&status=ACTIVE`);
      expect(active.body.data.items).toHaveLength(1);
      expect(active.body.data.items[0].id).toBe(a.id);

      const byProduct = await get(user, `?q=zeta`);
      expect(byProduct.body.data.items.some((i: { id: string }) => i.id === a.id)).toBe(true);

      const invalidSort = await get(user, `?sort=bogus`);
      expect(invalidSort.status).toBe(400);
    });

    it("duplicates as a DRAFT copy with associations, without events", async () => {
      const src = await newCampaign(user, {
        name: `Dup ${suffix}`,
        affiliateUrl: "https://vendor.example.com/dup",
      });
      await post(user, `/${src.id}/status`, { status: "ACTIVE" });
      const bonus = await prisma.bonus.create({
        data: { userId, name: `Dup Bonus ${suffix}` },
      });
      await post(user, `/${src.id}/assets`, { kind: "BONUS", resourceId: bonus.id });
      await post(user, `/${src.id}/events`, { eventType: "CLICK" });

      const dup = await post(user, `/${src.id}/duplicate`);
      expect(dup.status).toBe(201);
      const copy = dup.body.data.campaign;
      expect(copy.id).not.toBe(src.id);
      expect(copy.status).toBe("DRAFT");
      expect(copy.name).toBe(`Dup ${suffix} (Copy)`);
      expect(copy.affiliateUrl).toBe("https://vendor.example.com/dup");
      expect(copy.assetCount).toBe(1);

      const copyBonuses = await prisma.campaign.findUniqueOrThrow({
        where: { id: copy.id },
        include: { bonuses: true },
      });
      expect(copyBonuses.bonuses.map((b) => b.id)).toEqual([bonus.id]);
      expect(await prisma.campaignEvent.count({ where: { campaignId: copy.id } })).toBe(0);
      // Source untouched
      expect(await prisma.campaignEvent.count({ where: { campaignId: src.id } })).toBe(1);

      expect((await post(other, `/${src.id}/duplicate`)).status).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  describe("URL validation", () => {
    it("rejects malformed and non-http(s) URLs", async () => {
      expect((await post(user, "", { name: "u", affiliateUrl: "not a url" })).status).toBe(400);
      const js = await post(user, "", { name: "u", affiliateUrl: "javascript:alert(1)" });
      expect(js.status).toBe(400);
      const ftp = await post(user, "", { name: "u", trackingUrl: "ftp://example.com/file" });
      expect(ftp.status).toBe(400);

      const c = await newCampaign(user);
      const upd = await patch(user, `/${c.id}`, { trackingUrl: "data:text/html,hi" });
      expect(upd.status).toBe(400);
    });

    it("accepts http/https and normalises empty strings to null", async () => {
      const c = await newCampaign(user, {
        affiliateUrl: "http://example.com/a",
        trackingUrl: "https://example.com/t",
      });
      expect(c.affiliateUrl).toBe("http://example.com/a");
      const upd = await patch(user, `/${c.id}`, { affiliateUrl: "", trackingUrl: null });
      expect(upd.body.data.campaign.affiliateUrl).toBeNull();
      expect(upd.body.data.campaign.trackingUrl).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  describe("status transitions", () => {
    it("allows valid transitions and rejects invalid ones", async () => {
      const c = await newCampaign(user);
      const setStatus = (s: string) => post(user, `/${c.id}/status`, { status: s });

      // DRAFT cannot jump to PAUSED / COMPLETED / DRAFT
      expect((await setStatus("PAUSED")).status).toBe(409);
      expect((await setStatus("COMPLETED")).status).toBe(409);
      expect((await setStatus("DRAFT")).status).toBe(409);

      expect((await setStatus("ACTIVE")).status).toBe(200);
      expect((await setStatus("PAUSED")).body.data.campaign.status).toBe("PAUSED");
      expect((await setStatus("ACTIVE")).body.data.campaign.status).toBe("ACTIVE");
      expect((await setStatus("DRAFT")).status).toBe(409); // ACTIVE cannot go back to DRAFT
      expect((await setStatus("COMPLETED")).body.data.campaign.status).toBe("COMPLETED");
      expect((await setStatus("ACTIVE")).status).toBe(409);
      expect((await setStatus("ARCHIVED")).body.data.campaign.status).toBe("ARCHIVED");
    });

    it("requires ARCHIVED campaigns to return to DRAFT before ACTIVE", async () => {
      const c = await newCampaign(user);
      await post(user, `/${c.id}/status`, { status: "ARCHIVED" });
      const direct = await post(user, `/${c.id}/status`, { status: "ACTIVE" });
      expect(direct.status).toBe(409);
      expect(direct.body.error.message).toMatch(/DRAFT/);
      expect((await post(user, `/${c.id}/status`, { status: "DRAFT" })).status).toBe(200);
      expect((await post(user, `/${c.id}/status`, { status: "ACTIVE" })).status).toBe(200);
    });

    it("enforces transitions when status is sent via PATCH and rejects unknown statuses", async () => {
      const c = await newCampaign(user);
      expect((await patch(user, `/${c.id}`, { status: "COMPLETED" })).status).toBe(409);
      expect((await patch(user, `/${c.id}`, { status: "ACTIVE" })).status).toBe(200);
      expect((await post(user, `/${c.id}/status`, { status: "BOGUS" })).status).toBe(400);
    });

    it("allows ACTIVE without affiliate URLs but reports honest readiness", async () => {
      const c = await newCampaign(user);
      const res = await post(user, `/${c.id}/status`, { status: "ACTIVE" });
      expect(res.status).toBe(200);
      expect(res.body.data.campaign.status).toBe("ACTIVE");
      expect(res.body.data.readiness.canActivate).toBe(true);
      expect(res.body.data.readiness.ready).toBe(false);
      expect(res.body.data.readiness.missingRecommended).toContain("link");
    });
  });

  // -------------------------------------------------------------------------
  describe("asset associations and ownership", () => {
    it("attaches each supported kind owned by the user and rejects cross-user resources", async () => {
      const c = await newCampaign(user);
      const mk = async (owner: string) => {
        const tag = `${suffix}_${Math.random().toString(16).slice(2, 6)}`;
        const [landingPage, emailTemplate, emailCampaign, videoProject, thumbnail, bonus, bundle, write, media] =
          await Promise.all([
            prisma.landingPage.create({
              data: { userId: owner, title: `LP ${tag}`, publicId: `lp_${tag}`, document: {} },
            }),
            prisma.emailTemplate.create({
              data: { userId: owner, name: `ET ${tag}`, subject: "s", htmlContent: "<p>x</p>", textContent: "x" },
            }),
            prisma.emailCampaign.create({
              data: { userId: owner, name: `EC ${tag}`, subject: "s", htmlContent: "<p>x</p>", textContent: "x", audience: {} },
            }),
            prisma.videoProject.create({
              data: { userId: owner, title: `VP ${tag}`, productUrl: "https://example.com" },
            }),
            prisma.thumbnail.create({ data: { userId: owner, name: `TH ${tag}`, designJson: {} } }),
            prisma.bonus.create({ data: { userId: owner, name: `BO ${tag}` } }),
            prisma.bonusBundle.create({ data: { userId: owner, name: `BB ${tag}` } }),
            prisma.writeGeneration.create({
              data: { userId: owner, kind: "POST", title: `WR ${tag}`, input: {}, content: "c", providerKey: "test", creditCost: 0 },
            }),
            prisma.generatedAsset.create({
              data: { userId: owner, kind: "IMAGE", storageKey: `k_${tag}`, mimeType: "image/png", byteSize: 1 },
            }),
          ]);
        return [
          ["LANDING_PAGE", landingPage.id],
          ["EMAIL_TEMPLATE", emailTemplate.id],
          ["EMAIL_CAMPAIGN", emailCampaign.id],
          ["VIDEO_PROJECT", videoProject.id],
          ["THUMBNAIL", thumbnail.id],
          ["BONUS", bonus.id],
          ["BONUS_BUNDLE", bundle.id],
          ["WRITE", write.id],
          ["MEDIA", media.id],
        ] as const;
      };

      const mine = await mk(userId);
      const theirs = await mk(otherId);

      for (const [kind, resourceId] of mine) {
        const res = await post(user, `/${c.id}/assets`, { kind, resourceId, label: kind });
        expect(res.status, `attach ${kind}`).toBe(201);
        expect(res.body.data.asset.resourceAvailable).toBe(true);
      }
      for (const [kind, resourceId] of theirs) {
        const res = await post(user, `/${c.id}/assets`, { kind, resourceId });
        expect(res.status, `cross-user ${kind}`).toBe(404);
      }
      // wrong-kind id also rejected
      const wrongKind = await post(user, `/${c.id}/assets`, {
        kind: "LANDING_PAGE",
        resourceId: mine[5]![1],
      });
      expect(wrongKind.status).toBe(404);

      const listed = await get(user, `/${c.id}/assets`);
      expect(listed.body.data.assets).toHaveLength(9);
      expect(listed.body.data.assets.every((a: { resourceTitle: string }) => a.resourceTitle)).toBe(true);

      // duplicate attach conflicts
      const dup = await post(user, `/${c.id}/assets`, { kind: mine[0]![0], resourceId: mine[0]![1] });
      expect(dup.status).toBe(409);
    });

    it("does not let another user attach to or list my campaign's assets", async () => {
      const c = await newCampaign(user);
      const bonus = await prisma.bonus.create({ data: { userId: otherId, name: `OB ${suffix}` } });
      expect((await post(other, `/${c.id}/assets`, { kind: "BONUS", resourceId: bonus.id })).status).toBe(404);
      expect((await get(other, `/${c.id}/assets`)).status).toBe(404);
    });

    it("syncs M2M for BONUS, THUMBNAIL and BONUS_BUNDLE and detaches without deleting originals", async () => {
      const c = await newCampaign(user);
      const bonus = await prisma.bonus.create({ data: { userId, name: `M2M B ${suffix}` } });
      const thumb = await prisma.thumbnail.create({ data: { userId, name: `M2M T ${suffix}`, designJson: {} } });
      const bundle = await prisma.bonusBundle.create({ data: { userId, name: `M2M BB ${suffix}` } });
      const page = await prisma.landingPage.create({
        data: { userId, title: `LP ${suffix}`, publicId: `lpd_${suffix}`, document: {} },
      });

      const links: Record<string, string> = {};
      for (const [kind, resourceId] of [
        ["BONUS", bonus.id],
        ["THUMBNAIL", thumb.id],
        ["BONUS_BUNDLE", bundle.id],
        ["LANDING_PAGE", page.id],
      ] as const) {
        const res = await post(user, `/${c.id}/assets`, { kind, resourceId });
        expect(res.status).toBe(201);
        links[kind] = res.body.data.asset.id;
      }

      const connected = await prisma.campaign.findUniqueOrThrow({
        where: { id: c.id },
        include: { bonuses: true, thumbnails: true, bundles: true },
      });
      expect(connected.bonuses.map((b) => b.id)).toEqual([bonus.id]);
      expect(connected.thumbnails.map((t) => t.id)).toEqual([thumb.id]);
      expect(connected.bundles.map((b) => b.id)).toEqual([bundle.id]);

      for (const link of Object.values(links)) {
        const res = await del(user, `/${c.id}/assets/${link}`);
        expect(res.status).toBe(200);
      }

      const after = await prisma.campaign.findUniqueOrThrow({
        where: { id: c.id },
        include: { bonuses: true, thumbnails: true, bundles: true },
      });
      expect(after.bonuses).toHaveLength(0);
      expect(after.thumbnails).toHaveLength(0);
      expect(after.bundles).toHaveLength(0);
      expect(await prisma.campaignAsset.count({ where: { campaignId: c.id } })).toBe(0);

      // Originals still exist
      expect(await prisma.bonus.count({ where: { id: bonus.id } })).toBe(1);
      expect(await prisma.thumbnail.count({ where: { id: thumb.id } })).toBe(1);
      expect(await prisma.bonusBundle.count({ where: { id: bundle.id } })).toBe(1);
      expect(await prisma.landingPage.count({ where: { id: page.id } })).toBe(1);

      // Detaching again is a 404
      expect((await del(user, `/${c.id}/assets/${links.BONUS}`)).status).toBe(404);
    });

    it("deleting a campaign keeps attached originals", async () => {
      const c = await newCampaign(user);
      const page = await prisma.landingPage.create({
        data: { userId, title: `Keep ${suffix}`, publicId: `keep_${suffix}`, document: {} },
      });
      const bonus = await prisma.bonus.create({ data: { userId, name: `Keep B ${suffix}` } });
      await post(user, `/${c.id}/assets`, { kind: "LANDING_PAGE", resourceId: page.id });
      await post(user, `/${c.id}/assets`, { kind: "BONUS", resourceId: bonus.id });
      expect((await del(user, `/${c.id}`)).status).toBe(200);
      expect(await prisma.landingPage.count({ where: { id: page.id } })).toBe(1);
      expect(await prisma.bonus.count({ where: { id: bonus.id } })).toBe(1);
    });

    it("flags associations whose original resource was deleted", async () => {
      const c = await newCampaign(user);
      const page = await prisma.landingPage.create({
        data: { userId, title: `Gone ${suffix}`, publicId: `gone_${suffix}`, document: {} },
      });
      await post(user, `/${c.id}/assets`, { kind: "LANDING_PAGE", resourceId: page.id });
      await prisma.landingPage.delete({ where: { id: page.id } });
      const listed = await get(user, `/${c.id}/assets`);
      expect(listed.body.data.assets[0].resourceAvailable).toBe(false);
      const readiness = await get(user, `/${c.id}/readiness`);
      expect(readiness.body.data.readiness.missingOptional).toContain("landingPage");
    });
  });

  // -------------------------------------------------------------------------
  describe("readiness", () => {
    it("reports an honest checklist", async () => {
      const c = await newCampaign(user);
      const empty = (await get(user, `/${c.id}/readiness`)).body.data.readiness;
      expect(empty.canActivate).toBe(true);
      expect(empty.ready).toBe(false);
      expect(empty.missingRequired).toEqual([]);
      expect(empty.missingRecommended).toEqual(["link"]);
      expect(empty.missingOptional).toEqual(["landingPage"]);
      expect(empty.checks).toHaveLength(3);

      await patch(user, `/${c.id}`, { trackingUrl: "https://track.example.com/t" });
      const withLink = (await get(user, `/${c.id}/readiness`)).body.data.readiness;
      expect(withLink.ready).toBe(true);
      expect(withLink.missingRecommended).toEqual([]);
      // Landing page is optional but still reported as missing
      expect(withLink.missingOptional).toEqual(["landingPage"]);

      const page = await prisma.landingPage.create({
        data: { userId, title: `RP ${suffix}`, publicId: `rp_${suffix}`, document: {} },
      });
      await post(user, `/${c.id}/assets`, { kind: "LANDING_PAGE", resourceId: page.id });
      const full = (await get(user, `/${c.id}/readiness`)).body.data.readiness;
      expect(full.missingOptional).toEqual([]);
    });

    it("is not readable by other users", async () => {
      const c = await newCampaign(user);
      expect((await get(other, `/${c.id}/readiness`)).status).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  describe("analytics", () => {
    it("persists events and aggregates by type, day and source with honest tracking flags", async () => {
      const c = await newCampaign(user, { trafficSources: ["youtube", "email"] });

      const empty = (await get(user, `/${c.id}/analytics`)).body.data.analytics;
      expect(empty.totalEvents).toBe(0);
      expect(empty.tracking.externalAffiliateTrackingConnected).toBe(false);
      expect(empty.tracking.hasEvents).toBe(false);
      expect(empty.tracking.conversionRevenueAvailable).toBe(false);
      expect(empty.conversions.value).toBeNull();
      expect(empty.conversions.conversionRate).toBeNull();
      expect(empty.plannedTrafficSources).toEqual(["youtube", "email"]);

      const events = [
        { eventType: "CLICK", source: "youtube", occurredAt: "2026-05-01T10:00:00.000Z" },
        { eventType: "CLICK", source: "youtube", occurredAt: "2026-05-01T12:00:00.000Z" },
        { eventType: "CLICK", source: "email", occurredAt: "2026-05-02T09:00:00.000Z" },
        { eventType: "VISIT", occurredAt: "2026-05-02T09:30:00.000Z" },
        { eventType: "CONVERSION", source: "youtube", value: 49.5, occurredAt: "2026-05-03T09:00:00.000Z" },
      ];
      for (const e of events) {
        const res = await post(user, `/${c.id}/events`, e);
        expect(res.status).toBe(201);
      }
      expect(await prisma.campaignEvent.count({ where: { campaignId: c.id } })).toBe(5);

      const all = (await get(user, `/${c.id}/analytics`)).body.data.analytics;
      expect(all.totalEvents).toBe(5);
      expect(all.counts).toMatchObject({ CLICK: 3, VISIT: 1, CONVERSION: 1, LEAD: 0 });
      expect(all.trends.map((t: { date: string }) => t.date)).toEqual([
        "2026-05-01",
        "2026-05-02",
        "2026-05-03",
      ]);
      expect(all.trends[0]).toMatchObject({ total: 2, byType: { CLICK: 2 } });
      expect(all.sources[0]).toMatchObject({ source: "youtube", total: 3 });
      expect(all.sources.find((s: { source: string }) => s.source === "unattributed").total).toBe(1);
      expect(all.conversions.count).toBe(1);
      expect(all.conversions.value).toBe(49.5);
      expect(all.conversions.conversionRate).toBeCloseTo(1 / 3);
      expect(all.tracking.hasEvents).toBe(true);
      expect(all.tracking.externalAffiliateTrackingConnected).toBe(false);

      const filtered = (
        await get(user, `/${c.id}/analytics?from=2026-05-02T00:00:00.000Z&to=2026-05-02T23:59:59.000Z`)
      ).body.data.analytics;
      expect(filtered.totalEvents).toBe(2);
      expect(filtered.counts.CLICK).toBe(1);
      expect(filtered.counts.CONVERSION).toBe(0);
      expect(filtered.conversions.value).toBeNull();

      const badRange = await get(
        user,
        `/${c.id}/analytics?from=2026-06-01T00:00:00.000Z&to=2026-05-01T00:00:00.000Z`,
      );
      expect(badRange.status).toBe(400);
    });

    it("validates event input and isolates events per user", async () => {
      const c = await newCampaign(user);
      expect((await post(user, `/${c.id}/events`, { eventType: "NOPE" })).status).toBe(400);
      expect((await post(user, `/${c.id}/events`, { eventType: "CLICK", value: -1 })).status).toBe(400);
      expect((await post(other, `/${c.id}/events`, { eventType: "CLICK" })).status).toBe(404);
      expect((await get(other, `/${c.id}/analytics`)).status).toBe(404);
      expect(await prisma.campaignEvent.count({ where: { campaignId: c.id } })).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  describe("activity history", () => {
    it("records create, update, status and asset activity", async () => {
      const c = await newCampaign(user);
      await patch(user, `/${c.id}`, { name: `Activity ${suffix}` });
      await post(user, `/${c.id}/status`, { status: "ACTIVE" });
      const bonus = await prisma.bonus.create({ data: { userId, name: `ACT B ${suffix}` } });
      const attached = await post(user, `/${c.id}/assets`, { kind: "BONUS", resourceId: bonus.id });
      await del(user, `/${c.id}/assets/${attached.body.data.asset.id}`);

      const res = await get(user, `/${c.id}/activity`);
      expect(res.status).toBe(200);
      const actions = res.body.data.items.map((i: { action: string }) => i.action);
      expect(actions).toEqual(
        expect.arrayContaining(["created", "updated", "status_changed", "asset_attached", "asset_detached"]),
      );
      expect((await get(other, `/${c.id}/activity`)).status).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  describe("user isolation", () => {
    it("hides, forbids mutation of and excludes other users' campaigns", async () => {
      const c = await newCampaign(user, { name: `Isolated ${suffix}` });

      expect((await get(other, `/${c.id}`)).status).toBe(404);
      expect((await patch(other, `/${c.id}`, { name: "hijack" })).status).toBe(404);
      expect((await post(other, `/${c.id}/status`, { status: "ACTIVE" })).status).toBe(404);
      expect((await del(other, `/${c.id}`)).status).toBe(404);

      const list = await get(other, `?q=Isolated ${suffix}`);
      expect(list.body.data.items).toHaveLength(0);

      const still = await get(user, `/${c.id}`);
      expect(still.body.data.campaign.name).toBe(`Isolated ${suffix}`);
      expect(still.body.data.campaign.status).toBe("DRAFT");
    });
  });
});
