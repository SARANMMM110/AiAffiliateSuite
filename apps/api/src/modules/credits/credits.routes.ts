import { Router } from "express";
import {
  CreateCreditPurchaseEnquirySchema,
  PaginationQuerySchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import {
  createCreditPurchaseEnquiry,
  listMyCreditPurchaseEnquiries,
} from "./credit-purchase.service.js";
import {
  getCreditBalance,
  listCreditTransactions,
} from "./credit.service.js";

export const creditsRouter: Router = Router();

creditsRouter.use(requireAuth);

creditsRouter.get(
  "/balance",
  asyncHandler(async (req, res) => {
    const account = await getCreditBalance(req.user!.id);
    sendSuccess(res, {
      balance: account.balance,
      accountId: account.id,
      updatedAt: account.updatedAt.toISOString(),
    });
  }),
);

creditsRouter.get(
  "/transactions",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const result = await listCreditTransactions(
      req.user!.id,
      query.page,
      query.pageSize,
    );
    sendSuccess(
      res,
      {
        items: result.items.map((t) => ({
          id: t.id,
          type: t.type,
          amount: t.amount,
          previousBalance: t.previousBalance,
          resultingBalance: t.resultingBalance,
          description: t.description,
          referenceId: t.referenceId,
          createdAt: t.createdAt.toISOString(),
        })),
      },
      200,
      {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: result.totalPages,
      },
    );
  }),
);

creditsRouter.get(
  "/purchase-enquiries",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const result = await listMyCreditPurchaseEnquiries(
      req.user!.id,
      query.page,
      query.pageSize,
    );
    sendSuccess(res, result);
  }),
);

creditsRouter.post(
  "/purchase-enquiries",
  asyncHandler(async (req, res) => {
    const input = CreateCreditPurchaseEnquirySchema.parse(req.body);
    const enquiry = await createCreditPurchaseEnquiry(req.user!.id, input);
    sendSuccess(res, { enquiry }, 201);
  }),
);
