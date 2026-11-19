import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { prisma } from "../../database/prisma.js";
import { drainJobs } from "../jobs/worker.js";
import {
  cleanupUserByEmail,
  registerAndLogin,
} from "../../test/helpers.js";
import {
  activateLiveOpenAITextEnv,
  assertNoSecretLeak,
  hasOpenAIKey,
  installOneShotOpenAITextRegistry,
  isControlledLiveEnabled,
  restoreNonLiveTestDefaults,
} from "./controlled-live.helpers.js";

/**
 * Phase 3.9 — controlled LIVE Video Script generation only.
 * Requires RUN_LIVE_AI_TESTS=1. Exactly one OpenAI text call.
 * Does NOT call /generate-all, render, speech, or image providers.
 * Seeds productSummary via PATCH to avoid a live product-URL fetch.
 */

const runLive = isControlledLiveEnabled();
const hasKey = hasOpenAIKey();
const emails: string[] = [];

afterEach(async () => {
  restoreNonLiveTestDefaults();
  for (const email of emails.splice(0)) {
    await cleanupUserByEmail(email);
  }
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE Video Script (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasKey)(
      "generates video script via OpenAI once, persists, debits CREDIT_COST_VIDEO_SCRIPT",
      async () => {
        activateLiveOpenAITextEnv();
        const { registry, usage } = installOneShotOpenAITextRegistry();
        expect(registry.text.key).toBe("openai");

        const app = createApp();
        const user = await registerAndLogin(app, {
          email: `phase39_script_${Date.now()}@example.com`,
        });
        emails.push(user.email);

        const created = await user.agent
          .post("/api/videos")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            title: "NovaDesk script live check",
            productUrl: "https://example.com/novadesk",
            sceneCount: 3,
          });
        expect(created.status).toBe(201);
        const videoId = created.body.data.video.id as string;

        const patched = await user.agent
          .patch(`/api/videos/${videoId}`)
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            productName: "NovaDesk",
            productSummary:
              "Title: NovaDesk\n\nDescription: Fictional software that helps teams organize daily work with shared boards and progress views. No pricing claims.",
          });
        expect(patched.status).toBe(200);

        const before = await user.agent.get("/api/credits/balance");
        const beforeBalance = before.body.data.balance as number;
        expect(beforeBalance).toBeGreaterThanOrEqual(2);

        const scriptJob = await user.agent
          .post(`/api/videos/${videoId}/script`)
          .set("X-CSRF-Token", user.csrf ?? "");
        expect(scriptJob.status).toBe(202);
        assertNoSecretLeak(scriptJob.body, process.env.OPENAI_API_KEY);

        await drainJobs(20);
        await expect
          .poll(
            async () => {
              const afterScript = await user.agent.get(`/api/videos/${videoId}`);
              const video = afterScript.body.data.video;
              if (video?.script) return "ready";
              if (video?.status === "FAILED") return "failed";
              return "pending";
            },
            { timeout: 90_000 },
          )
          .toBe("ready");

        const afterScript = await user.agent.get(`/api/videos/${videoId}`);
        const video = afterScript.body.data.video;
        expect(video.script).toBeTruthy();
        expect(String(video.script).length).toBeGreaterThan(40);
        expect(video.scenes.length).toBe(3);
        expect(
          video.scenes.every(
            (s: { narrationText: string }) => s.narrationText.trim().length > 0,
          ),
        ).toBe(true);
        assertNoSecretLeak(afterScript.body, process.env.OPENAI_API_KEY);

        expect(usage.callCount).toBe(1);

        const saved = await prisma.videoProject.findUnique({
          where: { id: videoId },
          include: { scenes: true },
        });
        expect(saved?.script?.length ?? 0).toBeGreaterThan(40);
        expect(saved?.status).toBe("SCRIPT_READY");

        const after = await user.agent.get("/api/credits/balance");
        expect(after.body.data.balance).toBe(beforeBalance - 2);

        const tx = await user.agent.get("/api/credits/transactions");
        const items = tx.body.data.items as Array<{
          type: string;
          amount: number;
          description: string;
        }>;
        const scriptDebits = items.filter(
          (t) =>
            t.type === "AI_GENERATION" &&
            t.amount === -2 &&
            /script/i.test(t.description),
        );
        expect(scriptDebits.length).toBe(1);
        expect(items.some((t) => t.type === "REFUND")).toBe(false);
      },
      180_000,
    );
  },
);
