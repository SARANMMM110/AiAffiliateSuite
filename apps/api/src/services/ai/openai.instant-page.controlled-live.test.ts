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
  installSelectiveProductHtmlFetch,
  isControlledLiveEnabled,
  restoreNonLiveTestDefaults,
} from "./controlled-live.helpers.js";

/**
 * Phase 3.9 — controlled LIVE Instant Page AI enhancement.
 * Requires RUN_LIVE_AI_TESTS=1. Exactly one OpenAI text call.
 * Product HTML is stubbed so only OpenAI is live; no generate-all / speech / image.
 */

const runLive = isControlledLiveEnabled();
const hasKey = hasOpenAIKey();
const emails: string[] = [];
let restoreFetch: (() => void) | null = null;

afterEach(async () => {
  restoreFetch?.();
  restoreFetch = null;
  restoreNonLiveTestDefaults();
  for (const email of emails.splice(0)) {
    await cleanupUserByEmail(email);
  }
});

describe.skipIf(!runLive)(
  "CONTROLLED LIVE Instant Page AI (RUN_LIVE_AI_TESTS=1 only)",
  () => {
    it.skipIf(!hasKey)(
      "creates instant page with one OpenAI text enhancement and CREDIT_COST_INSTANT_PAGE debit",
      async () => {
        activateLiveOpenAITextEnv();
        const { registry, usage } = installOneShotOpenAITextRegistry();
        expect(registry.text.key).toBe("openai");

        restoreFetch = installSelectiveProductHtmlFetch(`<!doctype html>
<html><head>
  <meta property="og:title" content="NovaDesk" />
  <meta property="og:description" content="Organize daily team work with shared boards and clear progress." />
  <title>NovaDesk</title>
</head><body><h1>NovaDesk</h1></body></html>`);

        const app = createApp();
        const user = await registerAndLogin(app, {
          email: `phase39_page_${Date.now()}@example.com`,
        });
        emails.push(user.email);

        const before = await user.agent.get("/api/credits/balance");
        const beforeBalance = before.body.data.balance as number;
        expect(beforeBalance).toBeGreaterThanOrEqual(1);

        const res = await user.agent
          .post("/api/pages/instant")
          .set("X-CSRF-Token", user.csrf ?? "")
          .send({
            productUrl: "https://example.com/novadesk-product",
            affiliateLink: "https://example.com/aff/novadesk",
            title: "NovaDesk Instant Draft",
          });

        expect(res.status).toBe(201);
        expect(res.body.data.creditCost).toBe(1);
        expect(res.body.data.page?.id).toBeTruthy();
        expect(res.body.data.page?.aiEnhanced).toBe(true);
        const notes = (res.body.data.notes as string[]).join(" ");
        expect(notes.toLowerCase()).toMatch(/ai/);
        assertNoSecretLeak(res.body, process.env.OPENAI_API_KEY);

        expect(usage.callCount).toBe(1);
        expect(usage.textLength).toBeGreaterThan(20);

        const pageId = res.body.data.page.id as string;
        const saved = await prisma.landingPage.findUnique({
          where: { id: pageId },
        });
        expect(saved?.aiEnhanced).toBe(true);
        expect(saved?.sourceProductUrl).toBe(
          "https://example.com/novadesk-product",
        );

        const after = await user.agent.get("/api/credits/balance");
        expect(after.body.data.balance).toBe(beforeBalance - 1);

        const tx = await user.agent.get("/api/credits/transactions");
        const types = (tx.body.data.items as Array<{ type: string }>).map(
          (t) => t.type,
        );
        expect(types).toContain("AI_GENERATION");
        expect(types).not.toContain("REFUND");
      },
      120_000,
    );
  },
);
