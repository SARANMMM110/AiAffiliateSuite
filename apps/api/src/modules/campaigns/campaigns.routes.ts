import { Router } from "express";
import { z } from "zod";
import {
  AttachCampaignAssetSchema,
  CampaignAnalyticsQuerySchema,
  CampaignListQuerySchema,
  CampaignStatusTransitionSchema,
  CreateCampaignSchema,
  RecordCampaignEventSchema,
  UpdateCampaignSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import {
  attachCampaignAsset,
  changeCampaignStatus,
  createCampaign,
  deleteCampaign,
  detachCampaignAsset,
  duplicateCampaign,
  getAnalytics,
  getCampaign,
  getReadiness,
  listActivity,
  listCampaignAssets,
  listCampaigns,
  recordEvent,
  updateCampaign,
} from "./campaign.service.js";

/**
 * Campaign Studio API (mounted at /api/campaigns).
 * Not to be confused with /api/email/campaigns (EmailCampaign broadcasts).
 * Every route is scoped to the authenticated user; other users' campaigns
 * respond 404.
 */
export const campaignsRouter: Router = Router();

campaignsRouter.use(requireAuth);

/** Route params are `string | undefined` under noUncheckedIndexedAccess. */
const p = (value: string | undefined): string => value ?? "";

const ActivityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

campaignsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = CampaignListQuerySchema.parse(req.query);
    const { items, meta } = await listCampaigns(req.user!.id, query);
    sendSuccess(res, { items }, 200, meta);
  }),
);

campaignsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = CreateCampaignSchema.parse(req.body ?? {});
    const campaign = await createCampaign(req.user!.id, input);
    sendSuccess(res, { campaign }, 201);
  }),
);

campaignsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { campaign: await getCampaign(req.user!.id, p(req.params.id)) });
  }),
);

campaignsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateCampaignSchema.parse(req.body ?? {});
    const campaign = await updateCampaign(req.user!.id, p(req.params.id), input);
    sendSuccess(res, { campaign });
  }),
);

campaignsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await deleteCampaign(req.user!.id, p(req.params.id)));
  }),
);

campaignsRouter.post(
  "/:id/duplicate",
  asyncHandler(async (req, res) => {
    const campaign = await duplicateCampaign(req.user!.id, p(req.params.id));
    sendSuccess(res, { campaign }, 201);
  }),
);

campaignsRouter.post(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const { status } = CampaignStatusTransitionSchema.parse(req.body ?? {});
    const result = await changeCampaignStatus(req.user!.id, p(req.params.id), status);
    sendSuccess(res, result);
  }),
);

campaignsRouter.get(
  "/:id/readiness",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { readiness: await getReadiness(req.user!.id, p(req.params.id)) });
  }),
);

campaignsRouter.get(
  "/:id/assets",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      assets: await listCampaignAssets(req.user!.id, p(req.params.id)),
    });
  }),
);

campaignsRouter.post(
  "/:id/assets",
  asyncHandler(async (req, res) => {
    const input = AttachCampaignAssetSchema.parse(req.body ?? {});
    const asset = await attachCampaignAsset(req.user!.id, p(req.params.id), input);
    sendSuccess(res, { asset }, 201);
  }),
);

campaignsRouter.delete(
  "/:id/assets/:assetId",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await detachCampaignAsset(req.user!.id, p(req.params.id), p(req.params.assetId)),
    );
  }),
);

campaignsRouter.post(
  "/:id/events",
  asyncHandler(async (req, res) => {
    const input = RecordCampaignEventSchema.parse(req.body ?? {});
    const event = await recordEvent(req.user!.id, p(req.params.id), input);
    sendSuccess(res, { event }, 201);
  }),
);

campaignsRouter.get(
  "/:id/analytics",
  asyncHandler(async (req, res) => {
    const query = CampaignAnalyticsQuerySchema.parse(req.query);
    sendSuccess(res, {
      analytics: await getAnalytics(req.user!.id, p(req.params.id), query),
    });
  }),
);

campaignsRouter.get(
  "/:id/activity",
  asyncHandler(async (req, res) => {
    const { page, pageSize } = ActivityQuerySchema.parse(req.query);
    const { items, meta } = await listActivity(
      req.user!.id,
      p(req.params.id),
      page,
      pageSize,
    );
    sendSuccess(res, { items }, 200, meta);
  }),
);
