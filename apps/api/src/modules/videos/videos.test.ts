import { afterAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  createReadyPersonalVoiceForUser,
  registerAndLogin,
} from "../../test/helpers.js";
import { drainJobs } from "../../services/jobs/worker.js";
import { assertSafePublicHttpUrl } from "../../utils/ssrf.js";

const emails: string[] = [];

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("videos API", () => {
  const app = buildTestApp();

  it("creates project, analyzes, scripts, generates assets, renders", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);

    const voiceProfileId = await createReadyPersonalVoiceForUser(
      user.agent,
      user.csrf,
    );

    const withoutVoice = await user.agent
      .post("/api/videos")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        title: "Missing voice",
        productUrl: "https://example.com/widget",
        sceneCount: 3,
      });
    expect(withoutVoice.status).toBe(400);

    const created = await user.agent
      .post("/api/videos")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        title: "Demo promo",
        productUrl: "https://example.com/widget",
        sceneCount: 3,
        voiceProfileId,
      });
    expect(created.status).toBe(201);
    const videoId = created.body.data.video.id as string;

    const privateUrl = await user.agent
      .post("/api/videos")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        title: "Bad",
        productUrl: "http://127.0.0.1/admin",
        voiceProfileId,
      });
    expect(privateUrl.status).toBe(400);

    // Seed summary without relying on live network for script step.
    await user.agent
      .patch(`/api/videos/${videoId}`)
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({
        productName: "Widget Pro",
        productSummary:
          "Title: Widget Pro\n\nDescription: A useful widget described on the listing.",
      });

    const scriptJob = await user.agent
      .post(`/api/videos/${videoId}/script`)
      .set("X-CSRF-Token", user.csrf ?? "");
    expect(scriptJob.status).toBe(202);
    // Drain locally; if a shared-dev worker already claimed the job, poll for outcome.
    await drainJobs(10);
    await expect
      .poll(async () => {
        const afterScript = await user.agent.get(`/api/videos/${videoId}`);
        return afterScript.body.data.video.script ? "ready" : "pending";
      }, { timeout: 30_000 })
      .toBe("ready");

    const afterScript = await user.agent.get(`/api/videos/${videoId}`);
    expect(afterScript.body.data.video.script).toBeTruthy();
    expect(afterScript.body.data.video.scenes.length).toBe(3);
    expect(
      afterScript.body.data.video.scenes.every(
        (s: { narrationText: string }) => s.narrationText.trim().length > 0,
      ),
    ).toBe(true);

    const batch = await user.agent
      .post(`/api/videos/${videoId}/generate-all`)
      .set("X-CSRF-Token", user.csrf ?? "");
    expect(batch.status).toBe(202);
    await drainJobs(20);
    await expect
      .poll(async () => {
        const ready = await user.agent.get(`/api/videos/${videoId}`);
        const scenes = ready.body.data.video.scenes as Array<{
          imageAssetId: string | null;
          audioAssetId: string | null;
        }>;
        return scenes.every((s) => s.imageAssetId && s.audioAssetId)
          ? "ready"
          : "pending";
      }, { timeout: 60_000 })
      .toBe("ready");

    const ready = await user.agent.get(`/api/videos/${videoId}`);
    const scenes = ready.body.data.video.scenes as Array<{
      imageAssetId: string | null;
      audioAssetId: string | null;
      narrationText: string;
    }>;
    expect(scenes.every((s) => s.imageAssetId && s.audioAssetId)).toBe(true);

    const render = await user.agent
      .post(`/api/videos/${videoId}/render`)
      .set("X-CSRF-Token", user.csrf ?? "");
    expect(render.status).toBe(202);
    await drainJobs(10);
    await expect
      .poll(async () => {
        const completed = await user.agent.get(`/api/videos/${videoId}`);
        return completed.body.data.video.status === "COMPLETED" &&
          completed.body.data.video.renderAssetId
          ? "ready"
          : "pending";
      }, { timeout: 90_000 })
      .toBe("ready");

    const completed = await user.agent.get(`/api/videos/${videoId}`);
    expect(completed.body.data.video.status).toBe("COMPLETED");
    expect(completed.body.data.video.renderAssetId).toBeTruthy();

    const jobs = await user.agent.get(`/api/videos/${videoId}/jobs`);
    expect(jobs.status).toBe(200);
    expect(
      (jobs.body.data.items as Array<{ type: string; status: string }>).some(
        (j) => j.type === "VIDEO_RENDER" && j.status === "SUCCEEDED",
      ),
    ).toBe(true);

    const download = await user.agent.get(`/api/videos/${videoId}/download`);
    expect(download.status).toBe(200);
    expect(download.headers["content-type"]).toContain("video/mp4");
  });

  it("blocks SSRF targets", async () => {
    await expect(assertSafePublicHttpUrl("http://localhost/x")).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      assertSafePublicHttpUrl("http://192.168.0.1/x"),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
