import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";
import { listPlans } from "./plans.service.js";

export const plansRouter: Router = Router();

plansRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const plans = await listPlans();
    sendSuccess(res, { plans });
  }),
);
