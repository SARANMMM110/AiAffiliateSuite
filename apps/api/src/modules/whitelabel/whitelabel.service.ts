import { createHash } from "node:crypto";
import dns from "node:dns/promises";
import type {
  ConnectWhitelabelDomainInput,
  UpdateWhitelabelBrandInput,
  WhitelabelDnsRecord,
  WhitelabelDomain,
  WhitelabelMenuLabels,
  WhitelabelPublicBrand,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from "../../utils/errors.js";

async function requireWhitelabelOwner(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { plan: true },
  });
  if (!user?.plan?.allowsCustomDomain) {
    throw forbidden("Whitelabel plan required for custom domains");
  }
  return user;
}

function asMenuLabels(value: unknown): WhitelabelMenuLabels {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: WhitelabelMenuLabels = {};
  for (const [key, label] of Object.entries(value as Record<string, unknown>)) {
    if (typeof label === "string" && label.trim()) {
      out[key] = label.trim().slice(0, 40);
    }
  }
  return out;
}

function normalizeHostname(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
}

function platformHostname() {
  const cfg = env();
  if (cfg.PLATFORM_HOSTNAME?.trim()) {
    return normalizeHostname(cfg.PLATFORM_HOSTNAME);
  }
  try {
    return normalizeHostname(new URL(cfg.WEB_ORIGIN).hostname);
  } catch {
    return "localhost";
  }
}

function mintVerifyToken(ownerUserId: string, hostname: string) {
  const secret = env().SESSION_SECRET;
  return createHash("sha256")
    .update(`aas|${ownerUserId}|${hostname}|${secret}`)
    .digest("hex")
    .slice(0, 32);
}

function serializeDomain(row: {
  id: string;
  hostname: string;
  status: WhitelabelDomain["status"];
  brandName: string | null;
  companyName: string | null;
  tagline: string | null;
  logoUrl: string | null;
  iconUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  loginHeadline: string | null;
  loginBody: string | null;
  salesHeadline: string | null;
  salesBody: string | null;
  menuLabels: unknown;
  supportEmail: string | null;
  websiteUrl: string | null;
  verifyToken: string | null;
  dnsNotes: string | null;
  lastVerifyError: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
}): WhitelabelDomain {
  return {
    id: row.id,
    hostname: row.hostname,
    status: row.status,
    brandName: row.brandName,
    companyName: row.companyName,
    tagline: row.tagline,
    logoUrl: row.logoUrl,
    iconUrl: row.iconUrl,
    primaryColor: row.primaryColor,
    secondaryColor: row.secondaryColor,
    loginHeadline: row.loginHeadline,
    loginBody: row.loginBody,
    salesHeadline: row.salesHeadline,
    salesBody: row.salesBody,
    menuLabels: asMenuLabels(row.menuLabels),
    supportEmail: row.supportEmail,
    websiteUrl: row.websiteUrl,
    verifyToken: row.verifyToken,
    dnsNotes: row.dnsNotes,
    lastVerifyError: row.lastVerifyError,
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function buildDnsGuide(hostname: string, verifyToken: string | null) {
  const cfg = env();
  const platformHost = platformHostname();
  const parts = hostname.split(".");
  const isApex = parts.length <= 2;
  const records: WhitelabelDnsRecord[] = [];

  if (isApex) {
    if (cfg.SERVER_IP) {
      records.push({
        type: "A",
        host: "@",
        value: cfg.SERVER_IP,
        note: "Apex domain A record",
      });
    }
    records.push({
      type: "CNAME",
      host: "www",
      value: platformHost,
      note: "Optional www → platform",
    });
  } else {
    const sub = parts[0]!;
    records.push({
      type: "CNAME",
      host: sub,
      value: platformHost,
      note: "Point subdomain at the platform host",
    });
  }

  if (verifyToken) {
    records.push({
      type: "TXT",
      host: `_aas-verify`,
      value: `aas-verify=${verifyToken}`,
      note: "Ownership proof — required for Verify & connect",
    });
  }

  return {
    records,
    serverIp: cfg.SERVER_IP || null,
    platformHostname: platformHost,
    allowForce:
      cfg.NODE_ENV !== "production" && cfg.ALLOW_DOMAIN_FORCE_CONNECT === true,
  };
}

export async function listWhitelabelDomains(userId: string) {
  await requireWhitelabelOwner(userId);
  const rows = await prisma.whitelabelDomain.findMany({
    where: { ownerUserId: userId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(serializeDomain);
}

export async function connectWhitelabelDomain(
  userId: string,
  input: ConnectWhitelabelDomainInput,
) {
  await requireWhitelabelOwner(userId);
  const hostname = normalizeHostname(input.hostname);
  if (!hostname || !hostname.includes(".")) {
    throw badRequest("Enter a valid hostname like app.example.com");
  }
  if (hostname === platformHostname() || hostname === "localhost") {
    throw badRequest("Use your own custom hostname, not the platform host");
  }

  const existing = await prisma.whitelabelDomain.findUnique({
    where: { hostname },
  });
  const cfg = env();
  const allowDemoTakeover =
    cfg.NODE_ENV !== "production" &&
    cfg.ALLOW_DOMAIN_FORCE_CONNECT === true &&
    (hostname.endsWith(".demo.local") || hostname.endsWith(".local"));

  if (existing && existing.ownerUserId !== userId && !allowDemoTakeover) {
    throw conflict("This domain is already connected");
  }

  const verifyToken = mintVerifyToken(userId, hostname);
  const row = existing
    ? await prisma.whitelabelDomain.update({
        where: { id: existing.id },
        data: {
          ownerUserId: userId,
          status: "DNS",
          brandName: input.brandName?.trim() || existing.brandName,
          primaryColor: input.primaryColor || existing.primaryColor,
          verifyToken,
          lastVerifyError: null,
        },
      })
    : await prisma.whitelabelDomain.create({
        data: {
          ownerUserId: userId,
          hostname,
          brandName: input.brandName?.trim() || null,
          primaryColor: input.primaryColor || null,
          status: "DNS",
          verifyToken,
          menuLabels: {},
        },
      });

  return serializeDomain(row);
}

export async function markDnsDone(
  userId: string,
  domainId: string,
  notes?: string | null,
) {
  await requireWhitelabelOwner(userId);
  const row = await prisma.whitelabelDomain.findFirst({
    where: { id: domainId, ownerUserId: userId },
  });
  if (!row) throw notFound("Domain not found");

  const updated = await prisma.whitelabelDomain.update({
    where: { id: row.id },
    data: {
      status: "VERIFY",
      dnsNotes: notes?.trim() || row.dnsNotes,
      lastVerifyError: null,
    },
  });
  return serializeDomain(updated);
}

export async function verifyWhitelabelDomain(
  userId: string,
  domainId: string,
  opts: { force?: boolean } = {},
) {
  await requireWhitelabelOwner(userId);
  const cfg = env();
  const row = await prisma.whitelabelDomain.findFirst({
    where: { id: domainId, ownerUserId: userId },
  });
  if (!row) throw notFound("Domain not found");

  const allowForce =
    opts.force === true &&
    cfg.NODE_ENV !== "production" &&
    cfg.ALLOW_DOMAIN_FORCE_CONNECT;

  if (allowForce) {
    const updated = await prisma.whitelabelDomain.update({
      where: { id: row.id },
      data: {
        status: "ACTIVE",
        verifiedAt: new Date(),
        lastVerifyError: null,
      },
    });
    return serializeDomain(updated);
  }

  const checks = { resolveOk: false, txtOk: false, detail: "" };
  try {
    const looked = await dns.lookup(row.hostname);
    checks.resolveOk = Boolean(looked?.address);
  } catch {
    checks.detail = "Hostname does not resolve yet.";
  }

  if (row.verifyToken) {
    try {
      const txt = await dns.resolveTxt(`_aas-verify.${row.hostname}`);
      const flat = txt.flat().join(" ");
      checks.txtOk = flat.includes(`aas-verify=${row.verifyToken}`);
      if (!checks.txtOk) {
        checks.detail =
          checks.detail ||
          `TXT _aas-verify.${row.hostname} does not match ownership token.`;
      }
    } catch {
      checks.detail =
        checks.detail ||
        `Could not read TXT _aas-verify.${row.hostname}. Add the ownership record, wait for DNS, then retry.`;
    }
  }

  const ok = checks.txtOk || checks.resolveOk;
  if (!ok) {
    const updated = await prisma.whitelabelDomain.update({
      where: { id: row.id },
      data: {
        status: "FAILED",
        lastVerifyError:
          checks.detail ||
          "Could not verify domain. Add DNS + TXT, issue SSL in your host panel, then try again.",
      },
    });
    throw badRequest(
      updated.lastVerifyError || "Domain verification failed",
      serializeDomain(updated),
    );
  }

  const updated = await prisma.whitelabelDomain.update({
    where: { id: row.id },
    data: {
      status: "ACTIVE",
      verifiedAt: new Date(),
      lastVerifyError: null,
    },
  });
  return serializeDomain(updated);
}

export async function disconnectWhitelabelDomain(
  userId: string,
  domainId: string,
) {
  await requireWhitelabelOwner(userId);
  const row = await prisma.whitelabelDomain.findFirst({
    where: { id: domainId, ownerUserId: userId },
  });
  if (!row) throw notFound("Domain not found");

  const updated = await prisma.whitelabelDomain.update({
    where: { id: row.id },
    data: {
      status: "DISABLED",
      verifiedAt: null,
      lastVerifyError: null,
    },
  });
  return serializeDomain(updated);
}

export async function updateWhitelabelBrand(
  userId: string,
  domainId: string,
  input: UpdateWhitelabelBrandInput,
) {
  await requireWhitelabelOwner(userId);
  const row = await prisma.whitelabelDomain.findFirst({
    where: { id: domainId, ownerUserId: userId },
  });
  if (!row) throw notFound("Domain not found");
  if (row.status !== "ACTIVE") {
    throw forbidden(
      "Connect and verify your custom domain before saving branding. Branding publishes on that domain only.",
    );
  }

  const updated = await prisma.whitelabelDomain.update({
    where: { id: row.id },
    data: {
      ...(input.brandName !== undefined ? { brandName: input.brandName } : {}),
      ...(input.companyName !== undefined
        ? { companyName: input.companyName }
        : {}),
      ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
      ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
      ...(input.iconUrl !== undefined ? { iconUrl: input.iconUrl } : {}),
      ...(input.primaryColor !== undefined
        ? { primaryColor: input.primaryColor }
        : {}),
      ...(input.secondaryColor !== undefined
        ? { secondaryColor: input.secondaryColor }
        : {}),
      ...(input.loginHeadline !== undefined
        ? { loginHeadline: input.loginHeadline }
        : {}),
      ...(input.loginBody !== undefined ? { loginBody: input.loginBody } : {}),
      ...(input.salesHeadline !== undefined
        ? { salesHeadline: input.salesHeadline }
        : {}),
      ...(input.salesBody !== undefined ? { salesBody: input.salesBody } : {}),
      ...(input.menuLabels !== undefined ? { menuLabels: input.menuLabels } : {}),
      ...(input.supportEmail !== undefined
        ? { supportEmail: input.supportEmail }
        : {}),
      ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
    },
  });

  return serializeDomain(updated);
}

export async function getPublicBrandByHostname(
  hostnameRaw: string,
): Promise<WhitelabelPublicBrand | null> {
  const hostname = normalizeHostname(hostnameRaw);
  if (!hostname || hostname === "localhost" || hostname === "127.0.0.1") {
    return null;
  }
  if (hostname === platformHostname()) return null;

  const row = await prisma.whitelabelDomain.findFirst({
    where: { hostname, status: "ACTIVE" },
  });
  if (!row) return null;

  const brandName = row.brandName?.trim() || hostname;
  return {
    hostname: row.hostname,
    brandName,
    tagline: row.tagline,
    logoUrl: row.logoUrl,
    iconUrl: row.iconUrl,
    primaryColor: row.primaryColor,
    secondaryColor: row.secondaryColor,
    loginHeadline: row.loginHeadline,
    loginBody: row.loginBody,
    salesHeadline: row.salesHeadline,
    salesBody: row.salesBody,
    menuLabels: asMenuLabels(row.menuLabels),
    supportEmail: row.supportEmail,
  };
}

export async function getDnsGuideForDomain(userId: string, domainId: string) {
  await requireWhitelabelOwner(userId);
  const row = await prisma.whitelabelDomain.findFirst({
    where: { id: domainId, ownerUserId: userId },
  });
  if (!row) throw notFound("Domain not found");
  return {
    domain: serializeDomain(row),
    ...buildDnsGuide(row.hostname, row.verifyToken),
  };
}
