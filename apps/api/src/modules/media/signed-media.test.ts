import { afterAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { createSignedMediaToken } from "../../services/media/signed-url.js";

const emails: string[] = [];

afterAll(async () => {
  for (const email of emails) await cleanupUserByEmail(email);
});

describe("signed media access", () => {
  const app = buildTestApp();

  it("serves owned assets via short-lived token and rejects bad tokens", async () => {
    const owner = await registerAndLogin(app);
    emails.push(owner.email);

    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const uploaded = await owner.agent
      .post("/api/uploads")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .attach("file", png, { filename: "pixel.png", contentType: "image/png" });
    expect(uploaded.status).toBe(201);
    const assetId = uploaded.body.data.asset.id as string;

    const token = createSignedMediaToken(assetId, 120);
    const ok = await owner.agent.get(`/api/public/media/${token}`);
    expect(ok.status).toBe(200);
    expect(ok.headers["content-type"]).toContain("image/png");

    const bad = await owner.agent.get("/api/public/media/not-a-valid-token");
    expect(bad.status).toBe(400);
  });
});
