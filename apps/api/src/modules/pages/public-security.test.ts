import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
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

describe("public page security", () => {
  const app = buildTestApp();

  it("keeps drafts private and strips private user fields from public payloads", async () => {
    const owner = await registerAndLogin(app);
    emails.push(owner.email);

    const created = await owner.agent
      .post("/api/pages")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({ title: "Private Draft" });
    expect(created.status).toBe(201);
    const publicId = created.body.data.page.publicId as string;
    const pageId = created.body.data.page.id as string;

    // Owner can preview their own draft via the public URL.
    const draftPreview = await owner.agent.get(`/api/public/pages/${publicId}`);
    expect(draftPreview.status).toBe(200);
    expect(draftPreview.body.data.page.preview).toBe(true);
    expect(draftPreview.body.data.page.status).toBe("DRAFT");
    expect(draftPreview.body.data.page.email).toBeUndefined();
    expect(draftPreview.body.data.page.userId).toBeUndefined();

    // Anonymous visitors still cannot see unpublished drafts.
    const anonymous = await request(app).get(`/api/public/pages/${publicId}`);
    expect(anonymous.status).toBe(404);

    const published = await owner.agent
      .patch(`/api/pages/${pageId}`)
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({
        status: "PUBLISHED",
        document: {
          version: 1,
          settings: {},
          elements: [
            {
              id: "22222222-2222-2222-2222-222222222222",
              type: "html",
              order: 0,
              style: {},
              props: {
                html: '<p>Safe</p><script>alert(1)</script><img src=x onerror="alert(1)">',
              },
            },
          ],
        },
      });
    expect(published.status).toBe(200);

    const publicView = await owner.agent.get(`/api/public/pages/${publicId}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.page.preview).toBe(false);
    expect(publicView.body.data.page.email).toBeUndefined();
    expect(publicView.body.data.page.userId).toBeUndefined();
    expect(publicView.body.data.page.title).toBe("Private Draft");

    const html = published.body.data.page.document.elements[0].props.html as string;
    expect(html).toContain("Safe");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("alert(1)");

    const exported = await owner.agent.get(`/api/pages/${pageId}/export`);
    expect(exported.status).toBe(200);
    expect(exported.text).toContain("Safe");
    expect(exported.text).toContain("viewport");
    // User-supplied script/event handlers must stay stripped; a fixed countdown
    // helper script in the export template is allowed and not user-controlled.
    expect(exported.text).toContain('class="custom-html"><p>Safe</p>');
    expect(exported.text).not.toContain("alert(1)");
    expect(exported.text).not.toContain("onerror=");
  });
});
