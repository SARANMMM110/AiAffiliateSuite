import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { prisma } from "../../database/prisma.js";
import {
  assertUploadAllowed,
  createStorageProvider,
} from "../../services/storage/index.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

export const uploadsRouter: Router = Router();

uploadsRouter.post(
  "/",
  requireAuth,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw badRequest("file is required");
    }

    try {
      assertUploadAllowed(req.file.mimetype, req.file.size);
    } catch (err) {
      throw badRequest(err instanceof Error ? err.message : "Invalid upload");
    }

    const storage = createStorageProvider();
    const key = `users/${req.user!.id}/uploads/${randomUUID()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const stored = await storage.putObject({
      key,
      body: req.file.buffer,
      mimeType: req.file.mimetype,
    });

    const asset = await prisma.generatedAsset.create({
      data: {
        userId: req.user!.id,
        kind: req.file.mimetype.startsWith("image/")
          ? "IMAGE"
          : req.file.mimetype.startsWith("video/")
            ? "VIDEO"
            : req.file.mimetype.startsWith("audio/")
              ? "AUDIO"
              : "OTHER",
        status: "READY",
        storageKey: stored.key,
        mimeType: stored.mimeType,
        byteSize: stored.byteSize,
        checksum: stored.checksum,
        metadata: { originalName: req.file.originalname },
      },
    });

    sendSuccess(
      res,
      {
        asset: {
          id: asset.id,
          storageKey: asset.storageKey,
          mimeType: asset.mimeType,
          byteSize: asset.byteSize,
          url: `/api/uploads/${asset.id}`,
        },
      },
      201,
    );
  }),
);

uploadsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const asset = await prisma.generatedAsset.findUnique({
      where: { id: req.params.id },
    });
    if (!asset || asset.status === "DELETED") {
      throw notFound("Asset not found");
    }
    if (asset.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this asset");
    }

    const storage = createStorageProvider();
    const bytes = await storage.getObject(asset.storageKey);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.status(200).send(bytes);
  }),
);

uploadsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const asset = await prisma.generatedAsset.findUnique({
      where: { id: req.params.id },
    });
    if (!asset || asset.status === "DELETED") {
      throw notFound("Asset not found");
    }
    if (asset.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this asset");
    }

    const storage = createStorageProvider();
    await storage.deleteObject(asset.storageKey);
    await prisma.generatedAsset.update({
      where: { id: asset.id },
      data: { status: "DELETED" },
    });
    sendSuccess(res, { deleted: true });
  }),
);
