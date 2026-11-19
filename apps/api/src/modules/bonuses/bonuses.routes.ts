import { Router } from "express";
import { z } from "zod";
import {
  AttachBonusCampaignsSchema,
  BonusListQuerySchema,
  CreateBonusBundleSchema,
  CreateBonusSchema,
  GenerateBonusCoverSchema,
  UpdateBonusBundleSchema,
  UpdateBonusSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import * as bonusService from "./bonus.service.js";
import * as bundleService from "./bundle.service.js";

const BonusIdsBodySchema = z.object({
  bonusIds: z.array(z.string().uuid()).max(50),
});

/**
 * Public router (no auth) — mount at `/public/bonuses`.
 * GET /:slug  → only returns PUBLISHED bonuses.
 */
export const publicBonusesRouter: Router = Router();

publicBonusesRouter.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.getPublicBonusBySlug(req.params.slug!);
    sendSuccess(res, { bonus });
  }),
);

/**
 * Private router — mount at `/bonuses`.
 * Also exposes the public route `GET /bonuses/public/:slug` (no auth), declared
 * before `requireAuth` so it stays accessible.
 */
export const bonusesRouter: Router = Router();

bonusesRouter.get(
  "/public/:slug",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.getPublicBonusBySlug(req.params.slug!);
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.use(requireAuth);

/* ------------------------------ Bonus list/CRUD --------------------------- */

bonusesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = BonusListQuerySchema.parse(req.query);
    const result = await bonusService.listBonuses(req.user!.id, query);
    sendSuccess(res, { items: result.items }, 200, {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    });
  }),
);

bonusesRouter.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const stats = await bonusService.getBonusStats(req.user!.id);
    sendSuccess(res, { stats });
  }),
);

bonusesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = CreateBonusSchema.parse(req.body);
    const bonus = await bonusService.createBonus(req.user!.id, input);
    sendSuccess(res, { bonus }, 201);
  }),
);

/* --------------------------------- Bundles -------------------------------- */
// Declared before "/:id" so "bundles" is not treated as a bonus id.

bonusesRouter.get(
  "/bundles",
  asyncHandler(async (req, res) => {
    const bundles = await bundleService.listBundles(req.user!.id);
    sendSuccess(res, { items: bundles });
  }),
);

bonusesRouter.post(
  "/bundles",
  asyncHandler(async (req, res) => {
    const input = CreateBonusBundleSchema.parse(req.body);
    const bundle = await bundleService.createBundle(req.user!.id, input);
    sendSuccess(res, { bundle }, 201);
  }),
);

bonusesRouter.get(
  "/bundles/:bundleId",
  asyncHandler(async (req, res) => {
    const bundle = await bundleService.getBundle(
      req.params.bundleId!,
      req.user!.id,
    );
    sendSuccess(res, { bundle });
  }),
);

bonusesRouter.patch(
  "/bundles/:bundleId",
  asyncHandler(async (req, res) => {
    const input = UpdateBonusBundleSchema.parse(req.body);
    const bundle = await bundleService.updateBundle(
      req.params.bundleId!,
      req.user!.id,
      input,
    );
    sendSuccess(res, { bundle });
  }),
);

bonusesRouter.delete(
  "/bundles/:bundleId",
  asyncHandler(async (req, res) => {
    const result = await bundleService.deleteBundle(
      req.params.bundleId!,
      req.user!.id,
    );
    sendSuccess(res, result);
  }),
);

bonusesRouter.put(
  "/bundles/:bundleId/bonuses",
  asyncHandler(async (req, res) => {
    const { bonusIds } = BonusIdsBodySchema.parse(req.body);
    const bundle = await bundleService.setBundleBonuses(
      req.params.bundleId!,
      req.user!.id,
      bonusIds,
    );
    sendSuccess(res, { bundle });
  }),
);

bonusesRouter.post(
  "/bundles/:bundleId/reorder",
  asyncHandler(async (req, res) => {
    const { bonusIds } = BonusIdsBodySchema.parse(req.body);
    const bundle = await bundleService.reorderBundle(
      req.params.bundleId!,
      req.user!.id,
      bonusIds,
    );
    sendSuccess(res, { bundle });
  }),
);

bonusesRouter.post(
  "/bundles/:bundleId/publish",
  asyncHandler(async (req, res) => {
    const bundle = await bundleService.publishBundle(
      req.params.bundleId!,
      req.user!.id,
    );
    sendSuccess(res, { bundle });
  }),
);

bonusesRouter.post(
  "/bundles/:bundleId/unpublish",
  asyncHandler(async (req, res) => {
    const bundle = await bundleService.unpublishBundle(
      req.params.bundleId!,
      req.user!.id,
    );
    sendSuccess(res, { bundle });
  }),
);

bonusesRouter.post(
  "/bundles/:bundleId/archive",
  asyncHandler(async (req, res) => {
    const bundle = await bundleService.archiveBundle(
      req.params.bundleId!,
      req.user!.id,
    );
    sendSuccess(res, { bundle });
  }),
);

/* ------------------------------ Bonus by id ------------------------------- */

bonusesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.getBonus(req.params.id!, req.user!.id);
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.post(
  "/:id/generate-cover",
  asyncHandler(async (req, res) => {
    const input = GenerateBonusCoverSchema.parse(req.body);
    const result = await bonusService.generateBonusCover(
      req.params.id!,
      req.user!.id,
      input,
    );
    sendSuccess(res, result);
  }),
);

bonusesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateBonusSchema.parse(req.body);
    const bonus = await bonusService.updateBonus(
      req.params.id!,
      req.user!.id,
      input,
    );
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await bonusService.deleteBonus(req.params.id!, req.user!.id);
    sendSuccess(res, result);
  }),
);

bonusesRouter.post(
  "/:id/duplicate",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.duplicateBonus(
      req.params.id!,
      req.user!.id,
    );
    sendSuccess(res, { bonus }, 201);
  }),
);

bonusesRouter.post(
  "/:id/publish",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.publishBonus(req.params.id!, req.user!.id);
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.post(
  "/:id/unpublish",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.unpublishBonus(
      req.params.id!,
      req.user!.id,
    );
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.post(
  "/:id/archive",
  asyncHandler(async (req, res) => {
    const bonus = await bonusService.archiveBonus(req.params.id!, req.user!.id);
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.post(
  "/:id/campaigns",
  asyncHandler(async (req, res) => {
    const input = AttachBonusCampaignsSchema.parse(req.body);
    const bonus = await bonusService.attachCampaigns(
      req.params.id!,
      req.user!.id,
      input,
    );
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.post(
  "/:id/campaigns/detach",
  asyncHandler(async (req, res) => {
    const input = AttachBonusCampaignsSchema.parse(req.body);
    const bonus = await bonusService.detachCampaigns(
      req.params.id!,
      req.user!.id,
      input,
    );
    sendSuccess(res, { bonus });
  }),
);

bonusesRouter.delete(
  "/:id/campaigns/:campaignId",
  asyncHandler(async (req, res) => {
    const input = AttachBonusCampaignsSchema.parse({
      campaignIds: [req.params.campaignId],
    });
    const bonus = await bonusService.detachCampaigns(
      req.params.id!,
      req.user!.id,
      input,
    );
    sendSuccess(res, { bonus });
  }),
);
