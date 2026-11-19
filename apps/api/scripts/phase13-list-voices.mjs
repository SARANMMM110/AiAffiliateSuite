import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const rows = await prisma.voiceProfile.findMany({
  where: { status: { not: "DELETED" } },
  select: {
    id: true,
    name: true,
    status: true,
    providerKey: true,
    providerVoiceId: true,
    userId: true,
    sampleAssetId: true,
    consentAcceptedAt: true,
    createdAt: true,
    metadata: true,
  },
  orderBy: { updatedAt: "desc" },
  take: 30,
});

const out = rows.map((r) => {
  const meta =
    r.metadata && typeof r.metadata === "object" ? r.metadata : {};
  return {
    id: r.id,
    name: r.name,
    status: r.status,
    providerKey: r.providerKey,
    providerVoiceIdPrefix: r.providerVoiceId
      ? String(r.providerVoiceId).slice(0, 28)
      : null,
    hasSample: Boolean(r.sampleAssetId),
    hasConsent: Boolean(r.consentAcceptedAt),
    source: meta.source ?? null,
    createdAt: r.createdAt,
  };
});

console.log(JSON.stringify(out, null, 2));
await prisma.$disconnect();
