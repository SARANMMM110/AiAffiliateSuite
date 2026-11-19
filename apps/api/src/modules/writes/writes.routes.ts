import { Router } from "express";
import { PaginationQuerySchema, WriteRequestSchema } from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import { generateWriting, listWritings } from "./write.service.js";

export const writesRouter: Router = Router();

writesRouter.use(requireAuth);

writesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const result = await listWritings(
      req.user!.id,
      query.page,
      query.pageSize,
    );
    sendSuccess(res, { items: result.items }, 200, {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    });
  }),
);

writesRouter.post(
  "/generate",
  asyncHandler(async (req, res) => {
    const input = WriteRequestSchema.parse(req.body);
    const result = await generateWriting(req.user!.id, input);
    sendSuccess(res, { writing: result }, 201);
  }),
);
