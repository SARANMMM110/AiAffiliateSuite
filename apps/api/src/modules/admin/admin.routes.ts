import { Router } from "express";
import {
  CreateRegistrationInviteSchema,
  CreditPurchaseEnquiryStatusSchema,
  PaginationQuerySchema,
  PlanCodeSchema,
  UpdateAccessRequestEmailSchema,
  UpdateCreditPurchaseEnquirySchema,
  UpdatePlanMonthlyCreditsSchema,
} from "@aas/shared";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import {
  fulfillAdminCreditPurchaseEnquiry,
  listAdminCreditPurchaseEnquiries,
  updateAdminCreditPurchaseEnquiry,
} from "../credits/credit-purchase.service.js";
import {
  createRegistrationInvite,
  listRegistrationInvites,
  revokeRegistrationInvite,
} from "../invites/invites.service.js";
import {
  getAccessRequestEmail,
  setAccessRequestEmail,
} from "../platform-settings/platform-settings.service.js";
import {
  listPlans,
  updatePlanMonthlyCredits,
} from "../plans/plans.service.js";
import {
  adjustUserCreditsAsAdmin,
  getAdminUserDetail,
  listAdminJobs,
  listAdminUsers,
} from "./admin.service.js";

export const adminRouter: Router = Router();

adminRouter.use(requireAuth, requireRole("ADMIN"));

adminRouter.get(
  "/users",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const q =
      typeof req.query.q === "string" && req.query.q.trim()
        ? req.query.q.trim().slice(0, 200)
        : undefined;
    const result = await listAdminUsers({
      page: query.page,
      pageSize: query.pageSize,
      q,
    });
    // Pagination lives in `data` (Paginated<>) so clients that only read
    // `payload.data` still receive page/total without depending on `meta`.
    sendSuccess(res, {
      items: result.items,
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    });
  }),
);

adminRouter.get(
  "/users/:userId",
  asyncHandler(async (req, res) => {
    const userId = z.string().uuid().parse(req.params.userId);
    const detail = await getAdminUserDetail(userId);
    sendSuccess(res, detail);
  }),
);

adminRouter.post(
  "/users/:userId/credits/adjust",
  asyncHandler(async (req, res) => {
    const userId = z.string().uuid().parse(req.params.userId);
    const body = z
      .object({
        amount: z
          .number()
          .int()
          .refine((n) => n !== 0, { message: "amount must be non-zero" }),
        description: z.string().trim().min(3).max(500),
      })
      .parse(req.body);
    const result = await adjustUserCreditsAsAdmin({
      targetUserId: userId,
      adminUserId: req.user!.id,
      amount: body.amount,
      description: body.description,
    });
    sendSuccess(res, {
      balance: result.balance,
      transaction: {
        id: result.transaction.id,
        type: result.transaction.type,
        amount: result.transaction.amount,
        previousBalance: result.transaction.previousBalance,
        resultingBalance: result.transaction.resultingBalance,
        description: result.transaction.description,
        createdAt: result.transaction.createdAt.toISOString(),
      },
    });
  }),
);

adminRouter.get(
  "/jobs",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const result = await listAdminJobs({
      page: query.page,
      pageSize: query.pageSize,
      status,
    });
    sendSuccess(res, {
      items: result.items,
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    });
  }),
);

adminRouter.get(
  "/plans",
  asyncHandler(async (_req, res) => {
    const plans = await listPlans();
    sendSuccess(res, { plans });
  }),
);

adminRouter.patch(
  "/plans/:planCode/credits",
  asyncHandler(async (req, res) => {
    const planCode = PlanCodeSchema.parse(req.params.planCode);
    const body = UpdatePlanMonthlyCreditsSchema.parse(req.body);
    const plan = await updatePlanMonthlyCredits(planCode, body.monthlyCredits);
    sendSuccess(res, { plan });
  }),
);

adminRouter.get(
  "/credit-enquiries",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const statusRaw =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const status = statusRaw
      ? CreditPurchaseEnquiryStatusSchema.parse(statusRaw)
      : undefined;
    const result = await listAdminCreditPurchaseEnquiries({
      page: query.page,
      pageSize: query.pageSize,
      status,
    });
    sendSuccess(res, result);
  }),
);

adminRouter.patch(
  "/credit-enquiries/:enquiryId",
  asyncHandler(async (req, res) => {
    const enquiryId = z.string().uuid().parse(req.params.enquiryId);
    const body = UpdateCreditPurchaseEnquirySchema.parse(req.body);
    const enquiry = await updateAdminCreditPurchaseEnquiry(enquiryId, body);
    sendSuccess(res, { enquiry });
  }),
);

adminRouter.post(
  "/credit-enquiries/:enquiryId/fulfill",
  asyncHandler(async (req, res) => {
    const enquiryId = z.string().uuid().parse(req.params.enquiryId);
    const result = await fulfillAdminCreditPurchaseEnquiry(
      enquiryId,
      req.user!.id,
    );
    sendSuccess(res, result);
  }),
);

adminRouter.get(
  "/invites",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const result = await listRegistrationInvites({
      page: query.page,
      pageSize: query.pageSize,
    });
    sendSuccess(res, result);
  }),
);

adminRouter.post(
  "/invites",
  asyncHandler(async (req, res) => {
    const input = CreateRegistrationInviteSchema.parse(req.body);
    const result = await createRegistrationInvite(req.user!.id, input);
    sendSuccess(res, result, 201);
  }),
);

adminRouter.post(
  "/invites/:inviteId/revoke",
  asyncHandler(async (req, res) => {
    const inviteId = z.string().uuid().parse(req.params.inviteId);
    const invite = await revokeRegistrationInvite(inviteId);
    sendSuccess(res, { invite });
  }),
);

adminRouter.get(
  "/settings/access-request-email",
  asyncHandler(async (_req, res) => {
    const email = await getAccessRequestEmail();
    sendSuccess(res, { email });
  }),
);

adminRouter.patch(
  "/settings/access-request-email",
  asyncHandler(async (req, res) => {
    const body = UpdateAccessRequestEmailSchema.parse(req.body);
    const email = await setAccessRequestEmail(body.email);
    sendSuccess(res, { email });
  }),
);
