import type {
  ConnectWordpressSiteInput,
  PublishToWordpressInput,
  UpdateWordpressSiteInput,
  WordpressSiteSummary,
} from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { openSecret, sealSecret } from "../../services/crypto/secret-box.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { parsePageDocument } from "../pages/page-document.js";
import { renderPageHtmlForWordpress } from "../pages/html-export.js";
import {
  canonicalizeWordpressSiteUrl,
  createWordpressPage,
  testWordpressConnection,
  updateWordpressPage,
} from "./wordpress.client.js";

function mapSite(site: {
  id: string;
  label: string;
  siteUrl: string;
  username: string;
  appPassword: string;
  status: string;
  lastError: string | null;
  lastCheckedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): WordpressSiteSummary {
  return {
    id: site.id,
    label: site.label,
    siteUrl: site.siteUrl,
    username: site.username,
    status: site.status === "ERROR" ? "ERROR" : "CONNECTED",
    lastError: site.lastError,
    lastCheckedAt: site.lastCheckedAt?.toISOString() ?? null,
    hasAppPassword: Boolean(site.appPassword),
    createdAt: site.createdAt.toISOString(),
    updatedAt: site.updatedAt.toISOString(),
  };
}

async function requireOwnedSite(siteId: string, userId: string, role: string) {
  const site = await prisma.wordpressSite.findUnique({ where: { id: siteId } });
  if (!site) throw notFound("WordPress site not found");
  if (site.userId !== userId && role !== "ADMIN") {
    throw forbidden("You do not own this WordPress connection");
  }
  return site;
}

async function requireOwnedPage(pageId: string, userId: string, role: string) {
  const page = await prisma.landingPage.findUnique({ where: { id: pageId } });
  if (!page) throw notFound("Page not found");
  if (page.userId !== userId && role !== "ADMIN") {
    throw forbidden("You do not own this page");
  }
  return page;
}

function credentialsFromSite(site: {
  siteUrl: string;
  username: string;
  appPassword: string;
}) {
  const password = openSecret(site.appPassword);
  if (!password) throw badRequest("WordPress application password is missing");
  return {
    siteUrl: site.siteUrl,
    username: site.username,
    appPassword: password,
  };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export async function listWordpressSites(userId: string) {
  const sites = await prisma.wordpressSite.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
  return sites.map(mapSite);
}

export async function connectWordpressSite(
  userId: string,
  input: ConnectWordpressSiteInput,
) {
  const siteUrl = canonicalizeWordpressSiteUrl(input.siteUrl);
  const username = input.username.trim();
  const appPassword = input.appPassword.trim();
  const label =
    input.label?.trim() ||
    (() => {
      try {
        return new URL(siteUrl).host;
      } catch {
        return "WordPress site";
      }
    })();

  const verified = await testWordpressConnection({
    siteUrl,
    username,
    appPassword,
  });

  const existing = await prisma.wordpressSite.findUnique({
    where: { userId_siteUrl: { userId, siteUrl } },
  });

  const data = {
    label,
    siteUrl: verified.siteUrl,
    username,
    appPassword: sealSecret(appPassword)!,
    status: "CONNECTED",
    lastError: null as string | null,
    lastCheckedAt: new Date(),
  };

  const site = existing
    ? await prisma.wordpressSite.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.wordpressSite.create({
        data: {
          userId,
          ...data,
        },
      });

  return mapSite(site);
}

export async function updateWordpressSite(
  siteId: string,
  userId: string,
  role: string,
  input: UpdateWordpressSiteInput,
) {
  const site = await requireOwnedSite(siteId, userId, role);
  const nextUrl = input.siteUrl
    ? canonicalizeWordpressSiteUrl(input.siteUrl)
    : site.siteUrl;
  const nextUsername = input.username?.trim() || site.username;
  const nextPassword = input.appPassword?.trim()
    ? input.appPassword.trim()
    : openSecret(site.appPassword);
  if (!nextPassword) {
    throw badRequest("Application password is required");
  }

  const verified = await testWordpressConnection({
    siteUrl: nextUrl,
    username: nextUsername,
    appPassword: nextPassword,
  });

  const updated = await prisma.wordpressSite.update({
    where: { id: site.id },
    data: {
      label: input.label?.trim() || site.label,
      siteUrl: verified.siteUrl,
      username: nextUsername,
      appPassword: sealSecret(nextPassword)!,
      status: "CONNECTED",
      lastError: null,
      lastCheckedAt: new Date(),
    },
  });
  return mapSite(updated);
}

export async function deleteWordpressSite(
  siteId: string,
  userId: string,
  role: string,
) {
  await requireOwnedSite(siteId, userId, role);
  await prisma.wordpressSite.delete({ where: { id: siteId } });
  return { deleted: true as const };
}

export async function testSavedWordpressSite(
  siteId: string,
  userId: string,
  role: string,
) {
  const site = await requireOwnedSite(siteId, userId, role);
  try {
    const verified = await testWordpressConnection(credentialsFromSite(site));
    const updated = await prisma.wordpressSite.update({
      where: { id: site.id },
      data: {
        status: "CONNECTED",
        lastError: null,
        lastCheckedAt: new Date(),
        siteUrl: verified.siteUrl,
      },
    });
    return {
      site: mapSite(updated),
      connection: verified,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "WordPress connection failed";
    const updated = await prisma.wordpressSite.update({
      where: { id: site.id },
      data: {
        status: "ERROR",
        lastError: message,
        lastCheckedAt: new Date(),
      },
    });
    throw badRequest(message, { site: mapSite(updated) });
  }
}

export async function publishPageToWordpress(
  pageId: string,
  userId: string,
  role: string,
  input: PublishToWordpressInput,
) {
  const page = await requireOwnedPage(pageId, userId, role);
  const site = await requireOwnedSite(input.siteId, userId, role);
  const credentials = credentialsFromSite(site);
  const document = parsePageDocument(page.document);
  const title = input.title?.trim() || page.title;
  const slug = input.slug?.trim() || slugify(title) || page.publicId;
  const content = renderPageHtmlForWordpress({ title, document });
  const wpStatus = input.status;

  let remote;
  const reuseId =
    page.wordpressSiteId === site.id && page.wordpressPageId
      ? page.wordpressPageId
      : null;

  try {
    remote = reuseId
      ? await updateWordpressPage(credentials, reuseId, {
          title,
          content,
          slug,
          status: wpStatus,
        })
      : await createWordpressPage(credentials, {
          title,
          content,
          slug,
          status: wpStatus,
        });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "WordPress publish failed";
    await prisma.wordpressSite.update({
      where: { id: site.id },
      data: {
        status: "ERROR",
        lastError: message,
        lastCheckedAt: new Date(),
      },
    });
    throw badRequest(message);
  }

  const publishedAt = wpStatus === "publish" ? new Date() : page.publishedAt;
  const updated = await prisma.landingPage.update({
    where: { id: page.id },
    data: {
      title,
      status: wpStatus === "publish" ? "PUBLISHED" : page.status,
      publishedAt,
      wordpressSiteId: site.id,
      wordpressPageId: String(remote.id),
      wordpressUrl: remote.link,
      wordpressSyncedAt: new Date(),
    },
  });

  await prisma.wordpressSite.update({
    where: { id: site.id },
    data: {
      status: "CONNECTED",
      lastError: null,
      lastCheckedAt: new Date(),
    },
  });

  return {
    pageId: updated.id,
    wordpressPageId: String(remote.id),
    wordpressUrl: remote.link,
    status: updated.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    site: {
      id: site.id,
      label: site.label,
      siteUrl: site.siteUrl,
    },
  };
}
