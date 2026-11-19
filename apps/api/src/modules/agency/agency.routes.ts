import { Router } from "express";
import {
  AgencyChangeSubUserPlanSchema,
  AgencyCreateSubUserSchema,
  AgencyInviteSubUserSchema,
} from "@aas/shared";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import * as agency from "./agency.service.js";

export const agencyRouter: Router = Router();
agencyRouter.use(requireAuth);

agencyRouter.get(
  "/members",
  asyncHandler(async (req, res) => {
    const members = await agency.listAgencyMembers(req.user!.id);
    sendSuccess(res, { members });
  }),
);

agencyRouter.post(
  "/members/invite",
  asyncHandler(async (req, res) => {
    const input = AgencyInviteSubUserSchema.parse(req.body);
    const result = await agency.inviteAgencySubUser(req.user!.id, input);
    sendSuccess(res, result, 201);
  }),
);

agencyRouter.post(
  "/members",
  asyncHandler(async (req, res) => {
    const input = AgencyCreateSubUserSchema.parse(req.body);
    const result = await agency.createAgencySubUser(req.user!.id, input);
    sendSuccess(res, result, 201);
  }),
);

agencyRouter.patch(
  "/members/:membershipId/plan",
  asyncHandler(async (req, res) => {
    const membershipId = z.string().uuid().parse(req.params.membershipId);
    const input = AgencyChangeSubUserPlanSchema.parse(req.body);
    const membership = await agency.changeAgencySubUserPlan(
      req.user!.id,
      membershipId,
      input,
    );
    sendSuccess(res, { membership });
  }),
);
