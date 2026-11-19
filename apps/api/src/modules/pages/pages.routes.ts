import { Router } from "express";
import {
  CreatePageSchema,
  InstantPageSchema,
  PaginationQuerySchema,
  UpdatePageSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import * as pageService from "./page.service.js";

export const pagesRouter: Router = Router();

pagesRouter.use(requireAuth);

pagesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const result = await pageService.listPages(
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

pagesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = CreatePageSchema.parse(req.body);
    const page = await pageService.createPage(req.user!.id, input);
    sendSuccess(res, { page }, 201);
  }),
);

pagesRouter.post(
  "/instant",
  asyncHandler(async (req, res) => {
    const input = InstantPageSchema.parse(req.body);
    const result = await pageService.createInstantPage(req.user!.id, input);
    sendSuccess(res, result, 201);
  }),
);

pagesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const page = await pageService.getPage(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, { page });
  }),
);

pagesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = UpdatePageSchema.parse(req.body);
    const page = await pageService.updatePage(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      input,
    );
    sendSuccess(res, { page });
  }),
);

pagesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await pageService.deletePage(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, result);
  }),
);

pagesRouter.post(
  "/:id/clone",
  asyncHandler(async (req, res) => {
    const page = await pageService.clonePage(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, { page }, 201);
  }),
);

pagesRouter.get(
  "/:id/export",
  asyncHandler(async (req, res) => {
    const exported = await pageService.exportPageHtml(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${exported.filename}"`,
    );
    res.status(200).send(exported.html);
  }),
);
