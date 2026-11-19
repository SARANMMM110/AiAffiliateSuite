import { createHash, randomBytes } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import type { SegmentDefinition } from "@aas/shared";
import { PERSONALIZATION_VARS } from "@aas/shared";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createUnsubscribeToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function sanitizeEmailHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "a",
      "b",
      "br",
      "div",
      "em",
      "h1",
      "h2",
      "h3",
      "h4",
      "hr",
      "i",
      "img",
      "li",
      "ol",
      "p",
      "span",
      "strong",
      "table",
      "tbody",
      "td",
      "th",
      "thead",
      "tr",
      "u",
      "ul",
    ],
    allowedAttributes: {
      a: ["href", "name", "target", "rel", "style"],
      img: ["src", "alt", "width", "height", "style"],
      "*": ["style", "align", "width", "height", "bgcolor", "valign"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
  });
}

export function htmlToPlainText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const VAR_RE = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

export function findPersonalizationVars(content: string): string[] {
  const found = new Set<string>();
  for (const match of content.matchAll(VAR_RE)) {
    if (match[1]) found.add(match[1]);
  }
  return [...found];
}

export function unsupportedPersonalizationVars(content: string): string[] {
  const allowed = new Set<string>(PERSONALIZATION_VARS);
  return findPersonalizationVars(content).filter((v) => !allowed.has(v));
}

export function renderPersonalization(
  content: string,
  vars: Record<string, string>,
): string {
  return content.replace(VAR_RE, (_full, key: string) => {
    const value = vars[key];
    if (value === undefined || value === "") {
      if (key === "subscriber.firstName") return "there";
      return "";
    }
    return value;
  });
}

export type EligibilityResult =
  | { ok: true }
  | { ok: false; reason: string };

export function marketingEligibility(sub: {
  status: string;
  marketingConsent: boolean;
  unsubscribedAt: Date | null;
  suppressedAt: Date | null;
}): EligibilityResult {
  if (sub.status === "UNSUBSCRIBED" || sub.unsubscribedAt) {
    return { ok: false, reason: "unsubscribed" };
  }
  if (sub.status === "BOUNCED") return { ok: false, reason: "bounced" };
  if (sub.status === "COMPLAINED") return { ok: false, reason: "complained" };
  if (sub.status === "SUPPRESSED" || sub.suppressedAt) {
    return { ok: false, reason: "suppressed" };
  }
  if (!sub.marketingConsent) {
    return { ok: false, reason: "no_marketing_consent" };
  }
  if (sub.status !== "ACTIVE") {
    return { ok: false, reason: "inactive" };
  }
  return { ok: true };
}

/** Safe segment filter → Prisma where fragment (owner-scoped by caller). */
export function segmentToWhere(
  definition: SegmentDefinition,
  userId: string,
): Record<string, unknown> {
  const parts = definition.conditions.map((c) =>
    conditionToWhere(c, userId),
  );
  if (definition.combinator === "or") {
    return { OR: parts };
  }
  return { AND: parts };
}

function conditionToWhere(
  c: SegmentDefinition["conditions"][number],
  userId: string,
): Record<string, unknown> {
  switch (c.field) {
    case "email":
      return stringField("emailNormalized", c.op, c.value);
    case "firstName":
      return stringField("firstName", c.op, c.value);
    case "lastName":
      return stringField("lastName", c.op, c.value);
    case "status":
      return stringField("status", c.op, c.value);
    case "marketingConsent":
      if (c.op === "isTrue") return { marketingConsent: true };
      if (c.op === "isFalse") return { marketingConsent: false };
      return { marketingConsent: c.value === true || c.value === "true" };
    case "createdAt":
      return dateField("createdAt", c.op, c.value);
    case "consentAt":
      return dateField("consentAt", c.op, c.value);
    case "listId": {
      const ids = asStringArray(c.value);
      if (c.op === "notIn") {
        return {
          NOT: {
            listMembers: { some: { listId: { in: ids }, list: { userId } } },
          },
        };
      }
      return {
        listMembers: { some: { listId: { in: ids }, list: { userId } } },
      };
    }
    case "tagId": {
      const ids = asStringArray(c.value);
      if (c.op === "notIn") {
        return {
          NOT: { tags: { some: { tagId: { in: ids }, tag: { userId } } } },
        };
      }
      return { tags: { some: { tagId: { in: ids }, tag: { userId } } } };
    }
    default:
      return { id: "00000000-0000-0000-0000-000000000000" };
  }
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (value === undefined || value === null) return [];
  return [String(value)];
}

function stringField(
  field: string,
  op: string,
  value: unknown,
): Record<string, unknown> {
  const v = Array.isArray(value) ? value.map(String) : String(value ?? "");
  switch (op) {
    case "eq":
      return { [field]: Array.isArray(v) ? v[0] : v };
    case "neq":
      return { NOT: { [field]: Array.isArray(v) ? v[0] : v } };
    case "contains":
      return {
        [field]: {
          contains: Array.isArray(v) ? v[0] : v,
        },
      };
    case "startsWith":
      return {
        [field]: {
          startsWith: Array.isArray(v) ? v[0] : v,
        },
      };
    case "in":
      return { [field]: { in: asStringArray(value) } };
    case "notIn":
      return { [field]: { notIn: asStringArray(value) } };
    default:
      return { [field]: Array.isArray(v) ? v[0] : v };
  }
}

function dateField(
  field: string,
  op: string,
  value: unknown,
): Record<string, unknown> {
  const raw = Array.isArray(value) ? value[0] : value;
  const date = new Date(String(raw ?? ""));
  if (Number.isNaN(date.getTime())) {
    return { id: "00000000-0000-0000-0000-000000000000" };
  }
  if (op === "before") return { [field]: { lt: date } };
  if (op === "after") return { [field]: { gt: date } };
  return { [field]: date };
}
