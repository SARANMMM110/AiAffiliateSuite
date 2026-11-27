import { randomUUID } from "node:crypto";
import type { AiEmailAssistInput } from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { requireOpenAIApiKeyForProvider } from "../../services/ai/byok.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { applyCreditTransaction } from "../credits/credit.service.js";
import { badRequest, notFound } from "../../utils/errors.js";

function buildAssistPrompt(input: AiEmailAssistInput): {
  system: string;
  prompt: string;
  title: string;
} {
  const system =
    "You are an email marketing assistant for affiliate marketers. Never invent metrics, testimonials, prices, medical claims, or subscriber private data. Return editable drafts only.";

  if (input.kind === "subject_lines") {
    return {
      system,
      title: "Subject line suggestions",
      prompt: [
        "Suggest 5 subject lines and 3 preview-text options.",
        input.topic ? `Topic: ${input.topic}` : "",
        input.tone ? `Tone: ${input.tone}` : "",
        input.content ? `Draft context:\n${input.content.slice(0, 4000)}` : "",
        "Keep subjects under 60 characters when possible. Label each clearly.",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  if (input.kind === "campaign_analysis") {
    return {
      system,
      title: "Campaign analysis suggestions",
      prompt: [
        "Using ONLY the metrics summary provided, suggest qualitative improvements.",
        "Do not invent open rates, click rates, revenue, or delivery numbers.",
        "If metrics are missing, say what is unavailable.",
        input.metricsSummary
          ? `Metrics summary:\n${input.metricsSummary}`
          : "Metrics summary: (none provided)",
        input.content ? `Campaign context:\n${input.content.slice(0, 2000)}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  const action =
    input.kind === "rewrite"
      ? "Rewrite for clarity"
      : input.kind === "expand"
        ? "Expand"
        : input.kind === "shorten"
          ? "Shorten"
          : input.kind === "tone"
            ? "Adjust tone"
            : input.kind === "cta"
              ? "Improve the call to action"
              : input.kind === "grammar"
                ? "Improve grammar"
                : input.kind === "audience_adapt"
                  ? "Adapt for the audience"
                  : `Write a ${input.kind.replaceAll("_", " ")} email`;

  return {
    system,
    title: `Email assist: ${input.kind}`,
    prompt: [
      `${action}.`,
      input.topic ? `Topic: ${input.topic}` : "",
      input.audience ? `Audience: ${input.audience}` : "",
      input.tone ? `Tone: ${input.tone}` : "",
      input.productName ? `Product: ${input.productName}` : "",
      input.content ? `Current content:\n${input.content.slice(0, 20_000)}` : "",
      "Include a Subject: line. Mention {{unsubscribe_url}} in the body.",
      "Do not include private subscriber lists. You may reference {{subscriber.firstName}} personalization sparingly.",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export async function runEmailAiAssist(userId: string, input: AiEmailAssistInput) {
  const registry = getAIRegistry();
  const apiKey = await requireOpenAIApiKeyForProvider(
    userId,
    registry.text.key,
    "text",
  );
  if (!apiKey && !registry.text.isConfigured()) {
    throw badRequest(
      "AI text provider is not configured. Add your OpenAI API key in Settings.",
    );
  }

  let metricsSummary = input.metricsSummary;
  if (input.kind === "campaign_analysis" && input.campaignId) {
    const campaign = await prisma.emailCampaign.findFirst({
      where: { id: input.campaignId, userId },
    });
    if (!campaign) throw notFound("Campaign not found");
    const [accepted, delivered, opened, clicked, bounced] = await Promise.all([
      prisma.emailEvent.count({
        where: { type: "ACCEPTED", delivery: { campaignId: campaign.id } },
      }),
      prisma.emailEvent.count({
        where: { type: "DELIVERED", delivery: { campaignId: campaign.id } },
      }),
      prisma.emailEvent.count({
        where: { type: "OPENED", delivery: { campaignId: campaign.id } },
      }),
      prisma.emailEvent.count({
        where: { type: "CLICKED", delivery: { campaignId: campaign.id } },
      }),
      prisma.emailEvent.count({
        where: { type: "BOUNCED", delivery: { campaignId: campaign.id } },
      }),
    ]);
    metricsSummary = [
      `Campaign: ${campaign.name}`,
      `Accepted events: ${accepted}`,
      `Delivered events: ${delivered}`,
      `Opened events: ${opened}`,
      `Clicked events: ${clicked}`,
      `Bounced events: ${bounced}`,
      "Note: opens may be affected by privacy proxies; acceptance ≠ delivery.",
    ].join("\n");
  }

  const cost = env().CREDIT_COST_EMAIL_AI_ASSIST;
  const { system, prompt, title } = buildAssistPrompt({
    ...input,
    metricsSummary,
  });
  const referenceId = `email-ai:${input.kind}:${randomUUID()}`;

  let debit:
    | Awaited<ReturnType<typeof applyCreditTransaction>>
    | null = null;
  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: `Email AI assist (${input.kind})`,
      referenceId,
      metadata: { feature: "email_ai", kind: input.kind },
    });
  }

  try {
    const completion = await registry.text.generateText({
      system,
      prompt,
      maxTokens: 1200,
      apiKey,
    });

    const record = await prisma.writeGeneration.create({
      data: {
        userId,
        kind: "EMAIL",
        title,
        input: { ...input, metricsSummary },
        content: completion.text,
        providerKey: registry.text.key,
        creditCost: cost,
        creditTransactionId: debit?.transaction.id,
      },
    });

    return {
      id: record.id,
      kind: input.kind,
      title: record.title,
      content: record.content,
      creditCost: cost,
      creditTransactionId: debit?.transaction.id ?? null,
      providerKey: registry.text.key,
      createdAt: record.createdAt.toISOString(),
      metricsUsed: metricsSummary ?? null,
    };
  } catch (error) {
    if (debit && cost > 0) {
      await applyCreditTransaction({
        userId,
        type: "REFUND",
        amount: cost,
        description: "Refund: email AI assist failed",
        referenceId: `refund:${debit.transaction.id}`,
        metadata: { feature: "email_ai", kind: input.kind },
      });
    }
    throw error;
  }
}
