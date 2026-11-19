import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import {
  CreateThumbnailSchema,
  ThumbnailAiGenerateSchema,
  ThumbnailExportMetaSchema,
  ThumbnailListQuerySchema,
  UpdateThumbnailSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { badRequest, validationError } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";
import * as thumbnailService from "./thumbnail.service.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: thumbnailService.MAX_THUMBNAIL_EXPORT_BYTES,
    files: 1,
    fields: 10,
  },
});

/** Run multer and surface its errors as 400s instead of unhandled 500s. */
function uploadExportFile(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      return next(
        badRequest(
          err.code === "LIMIT_FILE_SIZE"
            ? "Export file exceeds the 10MB limit"
            : `Invalid upload: ${err.message}`,
        ),
      );
    }
    return next(err);
  });
}

export const thumbnailsRouter: Router = Router();

thumbnailsRouter.use(requireAuth);

/* Static paths first so they are not captured by "/:id". */

thumbnailsRouter.get(
  "/presets",
  asyncHandler(async (_req, res) => {
    sendSuccess(res, thumbnailService.listPresets());
  }),
);

thumbnailsRouter.get(
  "/templates",
  asyncHandler(async (req, res) => {
    const category =
      typeof req.query.category === "string" && req.query.category.trim()
        ? req.query.category.trim()
        : undefined;
    sendSuccess(res, await thumbnailService.listTemplates(category));
  }),
);

thumbnailsRouter.get(
  "/templates/:key",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      template: await thumbnailService.getTemplate(req.params.key!),
    });
  }),
);

thumbnailsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = ThumbnailListQuerySchema.parse(req.query);
    const result = await thumbnailService.listThumbnails(req.user!.id, query);
    sendSuccess(res, { items: result.items }, 200, {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    });
  }),
);

thumbnailsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = CreateThumbnailSchema.parse(req.body);
    const thumbnail = await thumbnailService.createThumbnail(
      req.user!.id,
      input,
    );
    sendSuccess(res, { thumbnail }, 201);
  }),
);

thumbnailsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const thumbnail = await thumbnailService.getThumbnail(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, { thumbnail });
  }),
);

thumbnailsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateThumbnailSchema.parse(req.body);
    const thumbnail = await thumbnailService.updateThumbnail(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      input,
    );
    sendSuccess(res, { thumbnail });
  }),
);

thumbnailsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await thumbnailService.deleteThumbnail(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
    );
  }),
);

thumbnailsRouter.post(
  "/:id/duplicate",
  asyncHandler(async (req, res) => {
    const thumbnail = await thumbnailService.duplicateThumbnail(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess(res, { thumbnail }, 201);
  }),
);

/** AI assist: modes background | concept | variations (image) and headlines (text). */
thumbnailsRouter.post(
  "/:id/ai",
  asyncHandler(async (req, res) => {
    const input = ThumbnailAiGenerateSchema.parse(req.body);
    const result = await thumbnailService.generateAi(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      input,
    );
    sendSuccess(res, result, 201);
  }),
);

/** Multipart PNG/JPEG export rendered by the client canvas (field: "file"). */
thumbnailsRouter.post(
  "/:id/export",
  uploadExportFile,
  asyncHandler(async (req, res) => {
    if (!req.file) throw validationError("file is required");

    const body = (req.body ?? {}) as Record<string, unknown>;
    const toNum = (v: unknown) =>
      typeof v === "string" && v.trim() !== "" ? Number(v) : undefined;
    const parsedMeta = ThumbnailExportMetaSchema.partial().safeParse({
      format: typeof body.format === "string" ? body.format : undefined,
      width: toNum(body.width),
      height: toNum(body.height),
    });
    if (!parsedMeta.success) {
      throw validationError("Invalid export metadata", parsedMeta.error.flatten());
    }

    const result = await thumbnailService.exportThumbnail({
      thumbnailId: req.params.id!,
      userId: req.user!.id,
      role: req.user!.role,
      file: {
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        size: req.file.size,
      },
      declared: parsedMeta.data,
    });
    sendSuccess(res, result, 201);
  }),
);
