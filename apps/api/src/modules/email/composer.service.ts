import type {
  CreateEmailDraftInput,
  CreateEmailTemplateInput,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { badRequest, notFound } from "../../utils/errors.js";
import {
  htmlToPlainText,
  renderPersonalization,
  sanitizeEmailHtml,
  unsupportedPersonalizationVars,
} from "./email.utils.js";

function assertPersonalization(...contents: string[]) {
  const bad = contents.flatMap((c) => unsupportedPersonalizationVars(c));
  if (bad.length) {
    throw badRequest(`Unsupported personalization variables: ${[...new Set(bad)].join(", ")}`);
  }
}

function ensureUnsubscribe(html: string, text: string) {
  const hasHtml = html.includes("{{unsubscribe_url}}") || /unsubscribe/i.test(html);
  const hasText = text.includes("{{unsubscribe_url}}") || /unsubscribe/i.test(text);
  if (!hasHtml || !hasText) {
    throw badRequest(
      "Marketing email content must include an unsubscribe link ({{unsubscribe_url}} recommended)",
    );
  }
}

function withComplianceFooter(html: string, text: string) {
  const address = env().EMAIL_BUSINESS_ADDRESS?.trim();
  const footerHtml = [
    `<hr/>`,
    `<p style="font-size:12px;color:#666">You are receiving this email because you opted in to marketing updates.`,
    address ? ` ${sanitizeEmailHtml(address)}.` : "",
    ` <a href="{{unsubscribe_url}}">Unsubscribe</a></p>`,
  ].join("");
  const footerText = [
    "",
    "---",
    "You are receiving this email because you opted in to marketing updates.",
    address ? address : "",
    "Unsubscribe: {{unsubscribe_url}}",
  ]
    .filter(Boolean)
    .join("\n");

  const htmlOut = html.includes("{{unsubscribe_url}}")
    ? html
    : `${html}${footerHtml}`;
  const textOut = text.includes("{{unsubscribe_url}}")
    ? text
    : `${text}\n${footerText}`;
  return { html: htmlOut, text: textOut };
}

const STARTER_TEMPLATES: Array<CreateEmailTemplateInput & { isStarter: true }> = [
  {
    name: "Welcome — clean intro",
    category: "welcome",
    subject: "Welcome, {{subscriber.firstName}}",
    previewText: "Thanks for joining — here’s what to expect",
    htmlContent: `<div><h1>Welcome, {{subscriber.firstName}}</h1><p>Thanks for joining our list. We’ll share practical updates — nothing spammy.</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p></div>`,
    textContent: `Welcome, {{subscriber.firstName}}\n\nThanks for joining our list. We’ll share practical updates — nothing spammy.\n\nUnsubscribe: {{unsubscribe_url}}`,
    isStarter: true,
  },
  {
    name: "Product spotlight",
    category: "promotional",
    subject: "A closer look at something useful",
    previewText: "Short, honest product notes",
    htmlContent: `<div><h2>Worth a look</h2><p>Hi {{subscriber.firstName}}, here’s a concise update you asked for.</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p></div>`,
    textContent: `Worth a look\n\nHi {{subscriber.firstName}}, here’s a concise update you asked for.\n\nUnsubscribe: {{unsubscribe_url}}`,
    isStarter: true,
  },
  {
    name: "Educational tip",
    category: "educational",
    subject: "One tip for {{subscriber.firstName}}",
    previewText: "A single actionable idea",
    htmlContent: `<div><h2>Today’s tip</h2><p>Keep it simple: focus on one improvement this week.</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p></div>`,
    textContent: `Today’s tip\n\nKeep it simple: focus on one improvement this week.\n\nUnsubscribe: {{unsubscribe_url}}`,
    isStarter: true,
  },
];

export async function ensureStarterTemplates(userId: string) {
  const count = await prisma.emailTemplate.count({
    where: { userId, isStarter: true },
  });
  if (count > 0) return;
  for (const t of STARTER_TEMPLATES) {
    const html = sanitizeEmailHtml(t.htmlContent);
    await prisma.emailTemplate.create({
      data: {
        userId,
        name: t.name,
        category: t.category,
        subject: t.subject,
        previewText: t.previewText,
        htmlContent: html,
        textContent: t.textContent,
        isStarter: true,
      },
    });
  }
}

export async function createTemplate(
  userId: string,
  input: CreateEmailTemplateInput,
) {
  assertPersonalization(input.htmlContent, input.textContent, input.subject);
  const html = sanitizeEmailHtml(input.htmlContent);
  const text = input.textContent.trim() || htmlToPlainText(html);
  const compliant = withComplianceFooter(html, text);
  ensureUnsubscribe(compliant.html, compliant.text);
  return prisma.emailTemplate.create({
    data: {
      userId,
      name: input.name,
      category: input.category,
      subject: input.subject,
      previewText: input.previewText,
      htmlContent: compliant.html,
      textContent: compliant.text,
    },
  });
}

export async function listTemplates(userId: string, q?: string) {
  await ensureStarterTemplates(userId);
  return prisma.emailTemplate.findMany({
    where: {
      userId,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { category: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: [{ isStarter: "desc" }, { updatedAt: "desc" }],
  });
}

export async function updateTemplate(
  userId: string,
  id: string,
  input: Partial<CreateEmailTemplateInput>,
) {
  const existing = await prisma.emailTemplate.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Template not found");
  const html = input.htmlContent
    ? sanitizeEmailHtml(input.htmlContent)
    : existing.htmlContent;
  const text = input.textContent?.trim() || existing.textContent;
  if (input.htmlContent || input.textContent || input.subject) {
    assertPersonalization(
      html,
      text,
      input.subject ?? existing.subject,
    );
    ensureUnsubscribe(html, text);
  }
  return prisma.emailTemplate.update({
    where: { id },
    data: {
      name: input.name,
      category: input.category,
      subject: input.subject,
      previewText: input.previewText,
      htmlContent: input.htmlContent ? html : undefined,
      textContent: input.textContent ? text : undefined,
    },
  });
}

export async function deleteTemplate(userId: string, id: string) {
  const existing = await prisma.emailTemplate.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Template not found");
  await prisma.emailTemplate.delete({ where: { id } });
  return { deleted: true as const };
}

export async function duplicateTemplate(userId: string, id: string) {
  const existing = await prisma.emailTemplate.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Template not found");
  return prisma.emailTemplate.create({
    data: {
      userId,
      name: `${existing.name} (Copy)`,
      category: existing.category,
      subject: existing.subject,
      previewText: existing.previewText,
      htmlContent: existing.htmlContent,
      textContent: existing.textContent,
      isStarter: false,
    },
  });
}

export async function createDraft(userId: string, input: CreateEmailDraftInput) {
  assertPersonalization(input.htmlContent, input.textContent, input.subject);
  const html = sanitizeEmailHtml(input.htmlContent);
  const text = input.textContent.trim() || htmlToPlainText(html);
  const compliant = withComplianceFooter(html, text);
  ensureUnsubscribe(compliant.html, compliant.text);
  return prisma.emailDraft.create({
    data: {
      userId,
      name: input.name,
      subject: input.subject,
      previewText: input.previewText,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
      htmlContent: compliant.html,
      textContent: compliant.text,
      templateId: input.templateId,
    },
  });
}

export async function listDrafts(userId: string) {
  return prisma.emailDraft.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
}

export async function updateDraft(
  userId: string,
  id: string,
  input: Partial<CreateEmailDraftInput>,
) {
  const existing = await prisma.emailDraft.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Draft not found");
  const html = input.htmlContent
    ? sanitizeEmailHtml(input.htmlContent)
    : existing.htmlContent;
  const text = input.textContent?.trim() || existing.textContent;
  if (input.htmlContent || input.textContent || input.subject) {
    assertPersonalization(html, text, input.subject ?? existing.subject);
    ensureUnsubscribe(html, text);
  }
  return prisma.emailDraft.update({
    where: { id },
    data: {
      name: input.name,
      subject: input.subject,
      previewText: input.previewText,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      replyTo: input.replyTo,
      htmlContent: input.htmlContent ? html : undefined,
      textContent: input.textContent ? text : undefined,
      templateId: input.templateId,
    },
  });
}

export async function deleteDraft(userId: string, id: string) {
  const existing = await prisma.emailDraft.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Draft not found");
  await prisma.emailDraft.delete({ where: { id } });
  return { deleted: true as const };
}

export async function duplicateDraft(userId: string, id: string) {
  const existing = await prisma.emailDraft.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Draft not found");
  return prisma.emailDraft.create({
    data: {
      userId,
      name: `${existing.name} (Copy)`,
      subject: existing.subject,
      previewText: existing.previewText,
      fromName: existing.fromName,
      fromEmail: existing.fromEmail,
      replyTo: existing.replyTo,
      htmlContent: existing.htmlContent,
      textContent: existing.textContent,
      templateId: existing.templateId,
    },
  });
}

export async function saveDraftAsTemplate(userId: string, draftId: string) {
  const draft = await prisma.emailDraft.findFirst({
    where: { id: draftId, userId },
  });
  if (!draft) throw notFound("Draft not found");
  return prisma.emailTemplate.create({
    data: {
      userId,
      name: draft.name,
      subject: draft.subject,
      previewText: draft.previewText,
      htmlContent: draft.htmlContent,
      textContent: draft.textContent,
    },
  });
}

export function previewContent(input: {
  subject: string;
  htmlContent: string;
  textContent: string;
  fromName?: string;
  sample?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
}) {
  assertPersonalization(input.htmlContent, input.textContent, input.subject);
  const vars = {
    "subscriber.firstName": input.sample?.firstName ?? "Alex",
    "subscriber.lastName": input.sample?.lastName ?? "Creator",
    "subscriber.email": input.sample?.email ?? "alex@example.com",
    "sender.name": input.fromName ?? "AI Affiliate Suite",
    unsubscribe_url: "https://example.com/unsubscribe/preview-token",
  };
  return {
    subject: renderPersonalization(input.subject, vars),
    html: renderPersonalization(sanitizeEmailHtml(input.htmlContent), vars),
    text: renderPersonalization(input.textContent, vars),
  };
}
