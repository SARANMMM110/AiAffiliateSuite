import { afterAll, describe, expect, it } from "vitest";
import {
  buildTestApp,
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import { drainJobs } from "../../services/jobs/worker.js";
import { TEST_PNG } from "../../services/ai/test.media.provider.js";

const emails: string[] = [];

afterAll(async () => {
  for (const email of emails) {
    await cleanupUserByEmail(email);
  }
});

describe("voices API", () => {
  const app = buildTestApp();

  it("creates voice with consent, trains via job, rejects cross-user access", async () => {
    const owner = await registerAndLogin(app);
    const other = await registerAndLogin(app);
    emails.push(owner.email, other.email);

    const created = await owner.agent
      .post("/api/voices")
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({
        name: "Owner Voice",
        consentConfirmed: true,
      });
    expect(created.status).toBe(201);
    const voiceId = created.body.data.voice.id as string;

    const denied = await other.agent.get(`/api/voices/${voiceId}`);
    expect(denied.status).toBe(403);

    // Minimal wav-like audio buffer accepted by MIME policy
    const wavHeader = Buffer.alloc(12_000);
    wavHeader.write("RIFF", 0);
    wavHeader.write("WAVE", 8);

    const trained = await owner.agent
      .post(`/api/voices/${voiceId}/train`)
      .set("X-CSRF-Token", owner.csrf ?? "")
      .attach("sample", wavHeader, {
        filename: "sample.wav",
        contentType: "audio/wav",
      });
    expect(trained.status).toBe(202);

    await drainJobs(5);

    const status = await owner.agent.get(
      `/api/voices/${voiceId}/training-status`,
    );
    expect(status.status).toBe(200);
    expect(status.body.data.status).toBe("READY");
    expect(status.body.data.jobStatus).toBe("COMPLETED");
    expect(status.body.data.job?.status).toBe("COMPLETED");
    expect(trained.body.data.analysis?.engine).toBe("local-signal");
    expect(Array.isArray(trained.body.data.analysis?.unsupported)).toBe(true);

    const settingsPatch = await owner.agent
      .patch(`/api/voices/${voiceId}`)
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({
        preferredSettings: {
          style: "professional",
          tone: "confident",
          speakingSpeed: 1.1,
          pitch: 0,
          expressiveness: 0.5,
          stability: 0.6,
          clarity: 0.7,
          emotionIntensity: 0.4,
          pauseLength: 0.3,
          emphasis: 0.3,
        },
      });
    expect(settingsPatch.status).toBe(200);
    expect(settingsPatch.body.data.voice.preferredSettings.style).toBe(
      "professional",
    );

    const configSave = await owner.agent
      .post(`/api/voices/${voiceId}/configurations`)
      .set("X-CSRF-Token", owner.csrf ?? "")
      .send({
        name: "Professional Narration",
        settings: {
          style: "professional",
          tone: "confident",
          speakingSpeed: 1.1,
          pitch: 0,
          expressiveness: 0.5,
          stability: 0.6,
          clarity: 0.7,
          emotionIntensity: 0.4,
          pauseLength: 0.3,
          emphasis: 0.3,
        },
      });
    expect(configSave.status).toBe(201);
    expect(configSave.body.data.configurationId).toBeTruthy();
    expect(
      configSave.body.data.voice.savedConfigurations?.[0]?.name,
    ).toBe("Professional Narration");

    // Mock custom voice id is visibly marked — not a silent built-in swap.
    const detail = await owner.agent.get(`/api/voices/${voiceId}`);
    expect(detail.body.data.voice.providerVoiceId).toMatch(/^mock_custom:/);

    const listed = await owner.agent.get("/api/voices");
    expect(
      listed.body.data.items.some(
        (v: { id: string; status: string }) =>
          v.id === voiceId && v.status === "READY",
      ),
    ).toBe(true);

    // silence unused import warning path for shared test asset
    expect(TEST_PNG.byteLength).toBeGreaterThan(10);

    const deleted = await owner.agent
      .delete(`/api/voices/${voiceId}`)
      .set("X-CSRF-Token", owner.csrf ?? "");
    expect(deleted.status).toBe(200);
  });

  it("rejects voice creation without consent", async () => {
    const user = await registerAndLogin(app);
    emails.push(user.email);
    const res = await user.agent
      .post("/api/voices")
      .set("X-CSRF-Token", user.csrf ?? "")
      .send({ name: "No Consent", consentConfirmed: false });
    expect(res.status).toBe(400);
  });
});
