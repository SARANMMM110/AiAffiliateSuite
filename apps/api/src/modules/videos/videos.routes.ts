import { Router } from "express";
import {
  CreateVideoProjectSchema,
  ReorderScenesSchema,
  UpdateVideoProjectSchema,
  UpdateVideoSceneSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { listJobsForResource } from "../../services/jobs/job.service.js";
import { prisma } from "../../database/prisma.js";
import { createStorageProvider } from "../../services/storage/index.js";
import {
  forbidden,
  notFound,
  validationError,
} from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";
import * as videoService from "./video.service.js";

export const videosRouter: Router = Router();

videosRouter.use(requireAuth);

videosRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await videoService.listVideos(req.user!.id));
  }),
);

videosRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = CreateVideoProjectSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid video", parsed.error.flatten());
    sendSuccess(res, await videoService.createVideo(req.user!.id, parsed.data), 201);
  }),
);

videosRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.getVideo(req.params.id!, req.user!.id, req.user!.role),
    );
  }),
);

videosRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const parsed = UpdateVideoProjectSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid update", parsed.error.flatten());
    sendSuccess(
      res,
      await videoService.updateVideo(
        req.params.id!,
        req.user!.id,
        req.user!.role,
        parsed.data,
      ),
    );
  }),
);

videosRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.deleteVideo(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
    );
  }),
);

videosRouter.post(
  "/:id/duplicate",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.duplicateVideo(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
      201,
    );
  }),
);

videosRouter.post(
  "/:id/analyze",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.enqueueAnalyze(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
      202,
    );
  }),
);

videosRouter.post(
  "/:id/script",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.enqueueScript(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
      202,
    );
  }),
);

videosRouter.post(
  "/:id/scenes",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.addScene(req.params.id!, req.user!.id, req.user!.role),
      201,
    );
  }),
);

videosRouter.post(
  "/:id/scenes/reorder",
  asyncHandler(async (req, res) => {
    const parsed = ReorderScenesSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid reorder", parsed.error.flatten());
    sendSuccess(
      res,
      await videoService.reorderScenes(
        req.params.id!,
        req.user!.id,
        req.user!.role,
        parsed.data,
      ),
    );
  }),
);

videosRouter.patch(
  "/:id/scenes/:sceneId",
  asyncHandler(async (req, res) => {
    const parsed = UpdateVideoSceneSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid scene", parsed.error.flatten());
    sendSuccess(
      res,
      await videoService.updateScene(
        req.params.id!,
        req.params.sceneId!,
        req.user!.id,
        req.user!.role,
        parsed.data,
      ),
    );
  }),
);

videosRouter.delete(
  "/:id/scenes/:sceneId",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.deleteScene(
        req.params.id!,
        req.params.sceneId!,
        req.user!.id,
        req.user!.role,
      ),
    );
  }),
);

videosRouter.post(
  "/:id/scenes/:sceneId/generate-image",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.enqueueSceneImage(
        req.params.id!,
        req.params.sceneId!,
        req.user!.id,
        req.user!.role,
      ),
      202,
    );
  }),
);

videosRouter.post(
  "/:id/scenes/:sceneId/generate-audio",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.enqueueSceneAudio(
        req.params.id!,
        req.params.sceneId!,
        req.user!.id,
        req.user!.role,
      ),
      202,
    );
  }),
);

videosRouter.post(
  "/:id/generate-all",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.enqueueGenerateAll(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
      202,
    );
  }),
);

videosRouter.post(
  "/:id/render",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await videoService.enqueueRender(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
      202,
    );
  }),
);

videosRouter.get(
  "/:id/jobs",
  asyncHandler(async (req, res) => {
    const jobs = await listJobsForResource(
      req.user!.id,
      "VideoProject",
      req.params.id!,
    );
    sendSuccess(res, {
      items: jobs.map((j) => ({
        id: j.id,
        type: j.type,
        status: j.status,
        progress: j.progress,
        errorMessage: j.errorMessage,
        createdAt: j.createdAt.toISOString(),
        finishedAt: j.finishedAt?.toISOString() ?? null,
      })),
    });
  }),
);

videosRouter.get(
  "/:id/download",
  asyncHandler(async (req, res) => {
    const video = await prisma.videoProject.findUnique({
      where: { id: req.params.id },
    });
    if (!video) throw notFound("Video project not found");
    if (video.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this video");
    }
    if (!video.renderAssetId) throw notFound("Rendered video not available");
    const asset = await prisma.generatedAsset.findUnique({
      where: { id: video.renderAssetId },
    });
    if (!asset || asset.status === "DELETED") throw notFound("Asset missing");
    if (asset.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this asset");
    }
    const storage = createStorageProvider();
    const bytes = await storage.getObject(asset.storageKey);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${video.title.replace(/[^a-zA-Z0-9._-]/g, "_")}.mp4"`,
    );
    res.status(200).send(bytes);
  }),
);
