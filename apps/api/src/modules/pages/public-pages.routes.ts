import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";
import { getPublishedPublicPage } from "./page.service.js";

export const publicPagesRouter: Router = Router();

publicPagesRouter.get(
  "/:publicId",
  asyncHandler(async (req, res) => {
    const page = await getPublishedPublicPage(
      req.params.publicId!,
      req.user
        ? { id: req.user.id, role: req.user.role }
        : null,
    );
    sendSuccess(res, { page });
  }),
);
