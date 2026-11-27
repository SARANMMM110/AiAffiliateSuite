import { randomBytes, randomUUID } from "node:crypto";
import type {
  CreatePageInput,
  InstantPageInput,
  PageDetail,
  PageDocument,
  PageSummary,
  UpdatePageInput,
} from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { env } from "../../config/env.js";
import { requireOpenAIApiKeyForProvider } from "../../services/ai/byok.js";
import { getAIRegistry } from "../../services/ai/registry.js";
import { AIProviderError } from "../../services/ai/types.js";
import {
  applyCreditTransaction,
} from "../credits/credit.service.js";
import { forbidden, notFound } from "../../utils/errors.js";
import { buildStarterDocument, parsePageDocument } from "./page-document.js";
import { extractProductFromUrl } from "./product-extract.js";
import { renderPageHtmlDocument } from "./html-export.js";

function publicId(): string {
  return randomBytes(9).toString("base64url");
}

function mapSummary(page: {
  id: string;
  title: string;
  publicId: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  affiliateLink: string | null;
  sourceProductUrl: string | null;
  publishedAt: Date | null;
  wordpressSiteId?: string | null;
  wordpressPageId?: string | null;
  wordpressUrl?: string | null;
  wordpressSyncedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): PageSummary {
  return {
    id: page.id,
    title: page.title,
    publicId: page.publicId,
    status: page.status,
    affiliateLink: page.affiliateLink,
    sourceProductUrl: page.sourceProductUrl,
    publishedAt: page.publishedAt?.toISOString() ?? null,
    wordpressSiteId: page.wordpressSiteId ?? null,
    wordpressPageId: page.wordpressPageId ?? null,
    wordpressUrl: page.wordpressUrl ?? null,
    wordpressSyncedAt: page.wordpressSyncedAt?.toISOString() ?? null,
    createdAt: page.createdAt.toISOString(),
    updatedAt: page.updatedAt.toISOString(),
  };
}

function mapDetail(page: {
  id: string;
  title: string;
  publicId: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  affiliateLink: string | null;
  sourceProductUrl: string | null;
  extractionNotes: string | null;
  aiEnhanced: boolean;
  projectId: string | null;
  document: unknown;
  publishedAt: Date | null;
  wordpressSiteId?: string | null;
  wordpressPageId?: string | null;
  wordpressUrl?: string | null;
  wordpressSyncedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): PageDetail {
  return {
    ...mapSummary(page),
    document: parsePageDocument(page.document),
    extractionNotes: page.extractionNotes,
    aiEnhanced: page.aiEnhanced,
    projectId: page.projectId,
  };
}

async function requireOwnedPage(pageId: string, userId: string, role: string) {
  const page = await prisma.landingPage.findUnique({ where: { id: pageId } });
  if (!page) throw notFound("Page not found");
  if (page.userId !== userId && role !== "ADMIN") {
    throw forbidden("You do not own this page");
  }
  return page;
}

export async function listPages(userId: string, page: number, pageSize: number) {
  const where = { userId };
  const [total, items] = await Promise.all([
    prisma.landingPage.count({ where }),
    prisma.landingPage.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return {
    items: items.map(mapSummary),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function createPage(userId: string, input: CreatePageInput) {
  const { assertWithinQuota } = await import("../plans/plan-limits.js");
  await assertWithinQuota(userId, "pages");

  const document = input.document
    ? parsePageDocument(input.document)
    : buildStarterDocument();

  const created = await prisma.landingPage.create({
    data: {
      userId,
      projectId: input.projectId,
      title: input.title,
      publicId: publicId(),
      document,
      status: "DRAFT",
    },
  });
  return mapDetail(created);
}

export async function getPage(
  pageId: string,
  userId: string,
  role: string,
) {
  const page = await requireOwnedPage(pageId, userId, role);
  return mapDetail(page);
}

export async function updatePage(
  pageId: string,
  userId: string,
  role: string,
  input: UpdatePageInput,
) {
  await requireOwnedPage(pageId, userId, role);
  const data: Record<string, unknown> = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.affiliateLink !== undefined) data.affiliateLink = input.affiliateLink;
  if (input.sourceProductUrl !== undefined) {
    data.sourceProductUrl = input.sourceProductUrl;
  }
  if (input.projectId !== undefined) data.projectId = input.projectId;
  if (input.document !== undefined) {
    data.document = parsePageDocument(input.document);
  }
  if (input.status !== undefined) {
    data.status = input.status;
    data.publishedAt =
      input.status === "PUBLISHED" ? new Date() : null;
  }

  const updated = await prisma.landingPage.update({
    where: { id: pageId },
    data,
  });
  return mapDetail(updated);
}

export async function deletePage(
  pageId: string,
  userId: string,
  role: string,
) {
  await requireOwnedPage(pageId, userId, role);
  await prisma.landingPage.delete({ where: { id: pageId } });
  return { deleted: true as const };
}

export async function clonePage(
  pageId: string,
  userId: string,
  role: string,
) {
  const source = await requireOwnedPage(pageId, userId, role);
  const cloned = await prisma.landingPage.create({
    data: {
      userId,
      projectId: source.projectId,
      title: `${source.title} (Copy)`,
      publicId: publicId(),
      status: "DRAFT",
      document: parsePageDocument(source.document),
      affiliateLink: source.affiliateLink,
      sourceProductUrl: source.sourceProductUrl,
      extractionNotes: source.extractionNotes,
      aiEnhanced: source.aiEnhanced,
      publishedAt: null,
    },
  });
  return mapDetail(cloned);
}

export async function getPublishedPublicPage(
  publicIdValue: string,
  viewer?: { id: string; role: string } | null,
) {
  const page = await prisma.landingPage.findUnique({
    where: { publicId: publicIdValue },
  });
  if (!page) {
    throw notFound("Published page not found");
  }

  const isOwner =
    Boolean(viewer) &&
    (page.userId === viewer!.id || viewer!.role === "ADMIN");

  if (page.status === "PUBLISHED") {
    return {
      title: page.title,
      publicId: page.publicId,
      document: parsePageDocument(page.document),
      publishedAt: page.publishedAt?.toISOString() ?? null,
      status: "PUBLISHED" as const,
      preview: false,
    };
  }

  // Owners (and admins) can preview drafts via the same public URL used by View.
  if (isOwner && page.status === "DRAFT") {
    return {
      title: page.title,
      publicId: page.publicId,
      document: parsePageDocument(page.document),
      publishedAt: null,
      status: "DRAFT" as const,
      preview: true,
    };
  }

  throw notFound("Published page not found");
}

export async function exportPageHtml(
  pageId: string,
  userId: string,
  role: string,
) {
  const page = await requireOwnedPage(pageId, userId, role);
  const html = renderPageHtmlDocument({
    title: page.title,
    document: parsePageDocument(page.document),
  });
  return { filename: `${page.publicId}.html`, html };
}

async function enhanceWithAI(input: {
  userId: string;
  extractedTitle: string | null;
  extractedDescription: string | null;
  affiliateLink: string;
}): Promise<{
  enhanced: Partial<{
    headline: string;
    subheadline: string;
    body: string;
    cta: string;
    bonusTitle: string;
    bonusDescription: string;
  }>;
  providerKey: string | null;
  notes: string[];
}> {
  const notes: string[] = [];
  const registry = getAIRegistry();
  let apiKey: string | undefined;
  try {
    apiKey = await requireOpenAIApiKeyForProvider(
      input.userId,
      registry.text.key,
      "text",
    );
  } catch (err) {
    notes.push(
      err instanceof Error
        ? err.message
        : "OpenAI API key missing. Page was built from extracted metadata only.",
    );
    if (registry.text.key === "openai") {
      return { enhanced: {}, providerKey: null, notes };
    }
  }
  if (!apiKey && !registry.text.isConfigured()) {
    notes.push(
      "AI text provider is not configured. Page was built from extracted metadata only.",
    );
    return { enhanced: {}, providerKey: null, notes };
  }

  try {
    const result = await registry.text.generateText({
      system:
        "You help marketers draft landing-page copy. Only use facts provided. Never invent product claims, testimonials, pricing, guarantees, or medical claims. Return strict JSON with keys: headline, subheadline, body, cta, bonusTitle, bonusDescription.",
      prompt: JSON.stringify({
        instruction:
          "Create promotional copy from the extracted product details. If details are missing, write editable placeholders that ask the marketer to fill verified information.",
        extractedTitle: input.extractedTitle,
        extractedDescription: input.extractedDescription,
        affiliateLink: input.affiliateLink,
        format: "json",
      }),
      maxTokens: 900,
      apiKey,
    });

    try {
      const parsed = JSON.parse(result.text) as Record<string, string>;
      return {
        enhanced: {
          headline: parsed.headline,
          subheadline: parsed.subheadline,
          body: parsed.body,
          cta: parsed.cta,
          bonusTitle: parsed.bonusTitle,
          bonusDescription: parsed.bonusDescription,
        },
        providerKey: registry.text.key,
        notes: ["AI copy suggestions were generated from extracted metadata."],
      };
    } catch {
      notes.push(
        "AI returned non-JSON content; using extracted metadata without AI rewrite.",
      );
      return { enhanced: {}, providerKey: registry.text.key, notes };
    }
  } catch (err) {
    const message =
      err instanceof AIProviderError
        ? err.message
        : err instanceof Error
          ? err.message
          : "AI enhancement failed";
    notes.push(`AI enhancement skipped: ${message}`);
    return { enhanced: {}, providerKey: null, notes };
  }
}

export async function createInstantPage(
  userId: string,
  input: InstantPageInput,
) {
  const cost = env().CREDIT_COST_INSTANT_PAGE;
  let debit:
    | Awaited<ReturnType<typeof applyCreditTransaction>>
    | null = null;

  if (cost > 0) {
    debit = await applyCreditTransaction({
      userId,
      type: "AI_GENERATION",
      amount: -cost,
      description: "Instant page generation",
      referenceId: `instant-page:${randomUUID()}`,
      metadata: { feature: "instant_page", productUrl: input.productUrl },
    });
  }

  try {
    const extracted = await extractProductFromUrl(input.productUrl);
    const { enhanced, notes: aiNotes, providerKey } = await enhanceWithAI({
      userId,
      extractedTitle: extracted.title,
      extractedDescription: extracted.description,
      affiliateLink: input.affiliateLink,
    });

    const document: PageDocument = buildStarterDocument({
      headline: enhanced.headline ?? extracted.title,
      subheadline: enhanced.subheadline,
      body: enhanced.body ?? extracted.description,
      ctaLabel: enhanced.cta,
      ctaHref: input.affiliateLink,
      imageSrc: extracted.imageUrl,
      bonusTitle: enhanced.bonusTitle,
      bonusDescription: enhanced.bonusDescription,
      productName: extracted.title,
    });

    const notes = [...extracted.notes, ...aiNotes];
    const aiEnhanced = Boolean(providerKey && Object.keys(enhanced).length);

    const created = await prisma.landingPage.create({
      data: {
        userId,
        title:
          input.title?.trim() ||
          extracted.title ||
          "Instant Page draft",
        publicId: publicId(),
        status: "DRAFT",
        document,
        affiliateLink: input.affiliateLink,
        sourceProductUrl: input.productUrl,
        extractionNotes: notes.join(" "),
        aiEnhanced,
      },
    });

    return {
      page: mapDetail(created),
      creditCost: cost,
      creditTransactionId: debit?.transaction.id ?? null,
      notes,
    };
  } catch (err) {
    if (debit) {
      await applyCreditTransaction({
        userId,
        type: "REFUND",
        amount: cost,
        description: "Refund: instant page generation failed",
        referenceId: `refund:${debit.transaction.id}`,
        metadata: { refundOf: debit.transaction.id },
      });
    }
    throw err;
  }
}
