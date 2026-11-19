import { afterAll, describe, expect, it, vi } from "vitest";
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

describe("pages API", () => {
  const app = buildTestApp();

  it("supports CRUD, clone, ownership, publish and export", async () => {
    const owner = await registerAndLogin(app);
    const other = await registerAndLogin(app);
    emails.push(owner.email, other.email);

    const created = await owner.agent
      .post("/api/pages")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({ title: "Launch Page" });
    expect(created.status).toBe(201);
    const pageId = created.body.data.page.id as string;
    expect(created.body.data.page.document.version).toBe(1);

    const listed = await owner.agent.get("/api/pages");
    expect(listed.status).toBe(200);
    expect(
      listed.body.data.items.some((p: { id: string }) => p.id === pageId),
    ).toBe(true);

    const forbidden = await other.agent.get(`/api/pages/${pageId}`);
    expect(forbidden.status).toBe(403);

    const updated = await owner.agent
      .patch(`/api/pages/${pageId}`)
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({
        status: "PUBLISHED",
        document: {
          version: 1,
          settings: {},
          elements: [
            {
              id: "11111111-1111-1111-1111-111111111111",
              type: "text",
              order: 0,
              style: {},
              props: { content: "Hello world", variant: "heading" },
            },
          ],
        },
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.page.status).toBe("PUBLISHED");

    const publicId = updated.body.data.page.publicId as string;
    const publicView = await owner.agent.get(`/api/public/pages/${publicId}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.page.title).toBe("Launch Page");

    const draftPublic = await owner.agent.get("/api/public/pages/does-not-exist");
    expect(draftPublic.status).toBe(404);

    const cloned = await owner.agent
      .post(`/api/pages/${pageId}/clone`)
      .set("X-CSRF-Token", owner.csrf ?? "");
    expect(cloned.status).toBe(201);
    expect(cloned.body.data.page.status).toBe("DRAFT");

    const exported = await owner.agent.get(`/api/pages/${pageId}/export`);
    expect(exported.status).toBe(200);
    expect(exported.text).toContain("Hello world");
    expect(exported.text).toContain("<!doctype html>");

    const deleted = await owner.agent
      .delete(`/api/pages/${pageId}`)
      .set("X-CSRF-Token", owner.csrf ?? "");
    expect(deleted.status).toBe(200);
  });

  it("creates an instant page with credit deduction and notes", async () => {
    const owner = await registerAndLogin(app);
    emails.push(owner.email);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => "text/html" },
        text: async () =>
          `<html><head>
            <meta property="og:title" content="Widget Pro" />
            <meta property="og:description" content="A useful widget for marketers." />
            <meta property="og:image" content="https://example.com/widget.png" />
            <title>Widget Pro</title>
          </head><body><h1>Widget Pro</h1></body></html>`,
      })),
    );

    const before = await owner.agent.get("/api/credits/balance");
    const beforeBalance = before.body.data.balance as number;

    const instant = await owner.agent
      .post("/api/pages/instant")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({
        productUrl: "https://example.com/product",
        affiliateLink: "https://example.com/aff/123",
      });

    expect(instant.status).toBe(201);
    expect(instant.body.data.page.sourceProductUrl).toBe(
      "https://example.com/product",
    );
    expect(instant.body.data.creditCost).toBe(2);
    expect(instant.body.data.notes.join(" ")).toMatch(/Extracted|AI/i);

    const after = await owner.agent.get("/api/credits/balance");
    expect(after.body.data.balance).toBe(beforeBalance - 1);

    vi.unstubAllGlobals();
  });
});
