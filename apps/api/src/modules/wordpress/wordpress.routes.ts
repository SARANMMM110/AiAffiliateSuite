import { Router } from "express";
import {
  ConnectWordpressSiteSchema,
  PublishToWordpressSchema,
  UpdateWordpressSiteSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import * as wordpressService from "./wordpress.service.js";

export const wordpressRouter: Router = Router();

wordpressRouter.use(requireAuth);

wordpressRouter.get(
  "/sites",
  asyncHandler(async (req, res) => {
    const sites = await wordpressService.listWordpressSites(req.user!.id);
    sendSuccess(res, { items: sites });
  }),
);

wordpressRouter.post(
  "/sites",
  asyncHandler(async (req, res) => {
    const input = ConnectWordpressSiteSchema.parse(req.body);
    const site = await wordpressService.connectWordpressSite(
      req.user!.id,
      input,
    );
    sendSuccess(res, { site }, 201);
  }),
);

wordpressRouter.patch(
  "/sites/:siteId",
  asyncHandler(async (req, res) => {
    const input = UpdateWordpressSiteSchema.parse(req.body);
    const site = await wordpressService.updateWordpressSite(
      req.params.siteId!,
      req.user!.id,
      req.user!.role,
      input,
    );
    sendSuccess(res, { site });
  }),
);

wordpressRouter.delete(
  "/sites/:siteId",
  asyncHandler(async (req, res) => {
    const result = await wordpressService.deleteWordpressSite(
      req.params.siteId!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, result);
  }),
);

wordpressRouter.post(
  "/sites/:siteId/test",
  asyncHandler(async (req, res) => {
    const result = await wordpressService.testSavedWordpressSite(
      req.params.siteId!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, result);
  }),
);

wordpressRouter.post(
  "/pages/:pageId/publish",
  asyncHandler(async (req, res) => {
    const input = PublishToWordpressSchema.parse(req.body);
    const result = await wordpressService.publishPageToWordpress(
      req.params.pageId!,
      req.user!.id,
      req.user!.role,
      input,
    );
    sendSuccess(res, { deploy: result });
  }),
);
