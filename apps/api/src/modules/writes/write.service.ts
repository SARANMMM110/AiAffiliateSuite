import { randomUUID } from "node:crypto";
import type { WriteKind, WriteRequestInput, WriteResult } from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { requireOpenAIApiKeyForProvider } from "../../services/ai/byok.js";
import { AIProviderError } from "../../services/ai/types.js";
import { applyCreditTransaction } from "../credits/credit.service.js";
import { badRequest } from "../../utils/errors.js";

function costFor(kind: WriteKind): number {
  const cfg = env();
  if (kind === "EMAIL") return cfg.CREDIT_COST_WRITE_EMAIL;
  if (kind === "DESCRIPTION") return cfg.CREDIT_COST_WRITE_DESCRIPTION;
  if (kind === "POST") return cfg.CREDIT_COST_WRITE_POST;
  if (kind === "HEADLINES") return cfg.CREDIT_COST_WRITE_HEADLINES;
  if (kind === "AD_COPY") return cfg.CREDIT_COST_WRITE_AD_COPY;
  return cfg.CREDIT_COST_WRITE_REVIEW;
}

function buildPrompt(input: WriteRequestInput): {
  system: string;
  prompt: string;
  title: string;
} {
  const system =
    "You are a careful affiliate marketing copywriter. Never invent product claims, pricing, testimonials, guarantees, or medical claims. Prefer editable drafts that ask the user to verify facts.";

  if (input.kind === "EMAIL") {
    return {
      system,
      title: `Email: ${input.topic.slice(0, 80)}`,
      prompt: [
        "Write a promotional email draft.",
        `Topic: ${input.topic}`,
        input.audience ? `Audience: ${input.audience}` : "",
        input.tone ? `Tone: ${input.tone}` : "",
        input.productUrl ? `Product URL: ${input.productUrl}` : "",
        input.affiliateLink ? `Affiliate link: ${input.affiliateLink}` : "",
        "Include a subject line on the first line as 'Subject: ...'.",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  if (input.kind === "DESCRIPTION") {
    return {
      system,
      title: `Description: ${input.productName.slice(0, 80)}`,
      prompt: [
        "Write a product/page description draft.",
        `Product name: ${input.productName}`,
        input.features ? `Known features/notes: ${input.features}` : "",
        input.audience ? `Audience: ${input.audience}` : "",
        input.affiliateLink ? `Affiliate link: ${input.affiliateLink}` : "",
        "If features are incomplete, say what should be verified instead of inventing details.",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  if (input.kind === "POST") {
    return {
      system,
      title: `Post: ${input.topic.slice(0, 80)}`,
      prompt: [
        "Write a short social post draft.",
        `Topic: ${input.topic}`,
        `Platform: ${input.platform}`,
        input.affiliateLink ? `Affiliate link: ${input.affiliateLink}` : "",
        "Keep it concise and editable.",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  if (input.kind === "HEADLINES") {
    return {
      system,
      title: `Headlines: ${input.topic.slice(0, 80)}`,
      prompt: [
        "Write 12 high-converting affiliate marketing headlines and hooks.",
        `Offer / topic: ${input.topic}`,
        input.audience ? `Audience: ${input.audience}` : "",
        input.affiliateLink ? `Affiliate link: ${input.affiliateLink}` : "",
        "Mix curiosity, benefit, urgency, and proof-style angles.",
        "Number the list. Do not invent specific stats, prices, or testimonials.",
        "After the list, add 3 short CTA lines the user can pair with a headline.",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  if (input.kind === "AD_COPY") {
    return {
      system,
      title: `Ad copy: ${input.topic.slice(0, 80)}`,
      prompt: [
        "Write paid-ad copy for an affiliate offer.",
        `Offer / topic: ${input.topic}`,
        `Channel: ${input.platform}`,
        input.audience ? `Audience: ${input.audience}` : "",
        input.affiliateLink ? `Affiliate link: ${input.affiliateLink}` : "",
        "Provide 3 complete ad variants.",
        "For each variant include: Primary text, Headline, Description, and CTA.",
        "Keep claims conservative and mark anything that must be verified.",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  return {
    system,
    title: `Review: ${input.productName.slice(0, 80)}`,
    prompt: [
      "Write a long-form affiliate product review article draft.",
      `Product name: ${input.productName}`,
      input.features ? `Known features/notes: ${input.features}` : "",
      input.audience ? `Audience: ${input.audience}` : "",
      input.affiliateLink ? `Affiliate link: ${input.affiliateLink}` : "",
      "Structure with: intro hook, who it is for, key benefits, honest caveats, how it compares (high level), FAQ, and a clear CTA.",
      "If details are incomplete, use placeholders like [VERIFY: …] instead of inventing facts.",
      "Aim for useful, skimmable markdown sections.",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export async function generateWriting(
  userId: string,
  input: WriteRequestInput,
): Promise<WriteResult> {
  const registry = getAIRegistry();
  const apiKey = await requireOpenAIApiKeyForProvider(
    userId,
    registry.text.key,
    "text",
  );
  if (!apiKey && !registry.text.isConfigured()) {
    throw badRequest(
      "AI text provider is not configured. Add your OpenAI API key in Settings, or set a server text provider.",
    );
  }

  const cost = costFor(input.kind);
  const { system, prompt, title } = buildPrompt(input);
  const referenceId = `write:${input.kind.toLowerCase()}:${randomUUID()}`;

  let debit:
    | Awaited<ReturnType<typeof applyCreditTransaction>>
    | null = null;

  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: `AI writing (${input.kind.toLowerCase()})`,
      referenceId,
      metadata: { feature: "write", kind: input.kind },
    });
  }

  try {
    const completion = await registry.text.generateText({
      system,
      prompt,
      maxTokens: input.kind === "REVIEW" ? 2200 : 1200,
      apiKey,
    });

    const record = await prisma.writeGeneration.create({
      data: {
        userId,
        kind: input.kind,
        title,
        input,
        content: completion.text,
        providerKey: registry.text.key,
        creditCost: cost,
        creditTransactionId: debit?.transaction.id ?? null,
      },
    });

    return {
      id: record.id,
      kind: record.kind,
      title: record.title,
      content: record.content,
      creditCost: record.creditCost,
      creditTransactionId: debit?.transaction.id ?? record.id,
      providerKey: record.providerKey,
      createdAt: record.createdAt.toISOString(),
    };
  } catch (err) {
    if (debit && cost > 0) {
      await applyCreditTransaction({
        userId,
        type: "REFUND",
        amount: cost,
        description: `Refund: AI writing failed (${input.kind.toLowerCase()})`,
        referenceId: `refund:${debit.transaction.id}`,
        metadata: {
          refundOf: debit.transaction.id,
          reason:
            err instanceof AIProviderError ? err.code : "generation_failed",
        },
      });
    }
    if (err instanceof AIProviderError) {
      throw badRequest(`AI generation failed: ${err.message}`);
    }
    throw err;
  }
}

export async function listWritings(
  userId: string,
  page: number,
  pageSize: number,
) {
  const where = { userId };
  const [total, items] = await Promise.all([
    prisma.writeGeneration.count({ where }),
    prisma.writeGeneration.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: items.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      content: item.content,
      creditCost: item.creditCost,
      creditTransactionId: item.creditTransactionId ?? item.id,
      providerKey: item.providerKey,
      createdAt: item.createdAt.toISOString(),
    })),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
