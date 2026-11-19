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

describe("uploads API", () => {
  const app = buildTestApp();

  it("uploads, retrieves, rejects unauthorized access, and deletes", async () => {
    const owner = await registerAndLogin(app);
    const other = await registerAndLogin(app);
    emails.push(owner.email, other.email);

    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );

    const uploaded = await owner.agent
      .post("/api/uploads")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .attach("file", png, {
        filename: "pixel.png",
        contentType: "image/png",
      });

    expect(uploaded.status).toBe(201);
    const assetId = uploaded.body.data.asset.id as string;

    const got = await owner.agent.get(`/api/uploads/${assetId}`);
    expect(got.status).toBe(200);
    expect(got.headers["content-type"]).toContain("image/png");

    const denied = await other.agent.get(`/api/uploads/${assetId}`);
    expect(denied.status).toBe(403);

    const deleted = await owner.agent
      .delete(`/api/uploads/${assetId}`)
      .set("X-CSRF-Token", owner.csrf ?? "");
    expect(deleted.status).toBe(200);

    const missing = await owner.agent.get(`/api/uploads/${assetId}`);
    expect(missing.status).toBe(404);
  });

  it("rejects invalid MIME types", async () => {
    const owner = await registerAndLogin(app);
    emails.push(owner.email);

    const res = await owner.agent
      .post("/api/uploads")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .attach("file", Buffer.from("not-an-image"), {
        filename: "notes.exe",
        contentType: "application/octet-stream",
      });

    expect(res.status).toBe(400);
  });
});
