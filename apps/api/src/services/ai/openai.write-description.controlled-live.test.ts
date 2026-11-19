import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { prisma } from "../../database/prisma.js";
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
 * Phase 3.9 — controlled LIVE Write → Description.
 * Requires RUN_LIVE_AI_TESTS=1. Exactly one OpenAI text call.
 * Does NOT run Write Email / Post / Instant Page / Video Script.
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
  "CONTROLLED LIVE Write Description (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasKey)(
      "generates DESCRIPTION via OpenAI once, persists, debits CREDIT_COST_WRITE_DESCRIPTION",
      async () => {
        activateLiveOpenAITextEnv();
        const { registry, usage } = installOneShotOpenAITextRegistry();
        expect(registry.text.key).toBe("openai");

        const app = createApp();
        const user = await registerAndLogin(app, {
          email: `phase39_desc_${Date.now()}@example.com`,
        });
        emails.push(user.email);

        const before = await user.agent.get("/api/credits/balance");
        const beforeBalance = before.body.data.balance as number;
        expect(beforeBalance).toBeGreaterThanOrEqual(1);

        const res = await user.agent
          .post("/api/writes/generate")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            kind: "DESCRIPTION",
            productName: "NovaDesk",
            features:
              "Team task boards, daily work overview, collaboration notes. Fictional product for controlled testing.",
            audience: "small software teams evaluating productivity tools",
          });

        expect(res.status).toBe(201);
        const writing = res.body.data.writing;
        expect(writing.kind).toBe("DESCRIPTION");
        expect(writing.providerKey).toBe("openai");
        expect(writing.creditCost).toBe(1);
        expect(String(writing.content).length).toBeGreaterThan(40);
        expect(String(writing.content).toLowerCase()).toMatch(/novadesk/);
        assertNoSecretLeak(res.body, process.env.OPENAI_API_KEY);

        expect(usage.callCount).toBe(1);
        expect(usage.textLength).toBeGreaterThan(40);

        const saved = await prisma.writeGeneration.findUnique({
          where: { id: writing.id },
        });
        expect(saved?.providerKey).toBe("openai");
        expect(saved?.kind).toBe("DESCRIPTION");
        expect(saved?.content.length).toBeGreaterThan(40);

        const after = await user.agent.get("/api/credits/balance");
        expect(after.body.data.balance).toBe(beforeBalance - 1);

        const tx = await user.agent.get("/api/credits/transactions");
        const newTypes = (tx.body.data.items as Array<{ type: string }>)
          .map((t) => t.type)
          .filter((t) => t === "AI_GENERATION" || t === "REFUND");
        expect(newTypes.filter((t) => t === "AI_GENERATION").length).toBeGreaterThanOrEqual(
          1,
        );
        expect(newTypes).not.toContain("REFUND");
      },
      90_000,
    );
  },
);
