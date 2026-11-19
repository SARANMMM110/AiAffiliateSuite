import type { PlanFeatures } from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { forbidden, unauthorized } from "../../utils/errors.js";
import { PlanFeaturesSchema } from "@aas/shared";

type LimitResource = "pages" | "campaigns" | "videos";
type BooleanFeature =
  | "voiceTraining"
  | "emailAutomation"
  | "thumbnails"
  | "bonuses";

async function loadPlanContext(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { plan: true },
  });
  if (!user || !user.isActive) throw unauthorized();
  return user;
}

function parseFeatures(raw: unknown): PlanFeatures | null {
  if (raw == null) return null;
  const parsed = PlanFeaturesSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Admins and users without an assigned plan stay unrestricted (legacy safety). */
export async function getPlanFeaturesForUser(
  userId: string,
): Promise<PlanFeatures | null> {
  const user = await loadPlanContext(userId);
  if (user.role === "ADMIN") return null;
  if (!user.plan) return null;
  return parseFeatures(user.plan.features);
}

export async function assertFeatureEnabled(
  userId: string,
  feature: BooleanFeature,
  label: string,
) {
  const features = await getPlanFeaturesForUser(userId);
  if (!features) return;
  if (!features[feature]) {
    throw forbidden(
      `${label} is not included in your current plan. Upgrade to unlock it.`,
    );
  }
}

export async function assertWithinQuota(
  userId: string,
  resource: LimitResource,
) {
  const features = await getPlanFeaturesForUser(userId);
  if (!features) return;

  const limit =
    resource === "pages"
      ? features.maxPages
      : resource === "campaigns"
        ? features.maxCampaigns
        : features.maxVideos;

  if (limit == null) return;

  const count =
    resource === "pages"
      ? await prisma.landingPage.count({ where: { userId } })
      : resource === "campaigns"
        ? await prisma.campaign.count({ where: { userId } })
        : await prisma.videoProject.count({ where: { userId } });

  if (count >= limit) {
    throw forbidden(
      `Your plan allows up to ${limit} ${resource}. Upgrade or remove existing items to continue.`,
    );
  }
}
