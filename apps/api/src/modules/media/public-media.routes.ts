import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { prisma } from "../../database/prisma.js";
import { createStorageProvider } from "../../services/storage/index.js";
import { verifySignedMediaToken } from "../../services/media/signed-url.js";
import { badRequest, notFound } from "../../utils/errors.js";

/**
 * Short-lived signed media access for cloud renderers (e.g. Creatomate).
 * Tokens expire quickly and do not grant listing or other asset access.
 */
export const publicMediaRouter: Router = Router();

publicMediaRouter.get(
  "/:token",
  asyncHandler(async (req, res) => {
    let payload;
    try {
      payload = verifySignedMediaToken(req.params.token!);
    } catch {
      throw badRequest("Invalid or expired media token");
    }

    const asset = await prisma.generatedAsset.findUnique({
      where: { id: payload.assetId },
    });
    if (!asset || asset.status === "DELETED") {
      throw notFound("Asset not found");
    }

    const storage = createStorageProvider();
    const bytes = await storage.getObject(asset.storageKey);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("Cache-Control", "private, max-age=60");
    res.status(200).send(bytes);
  }),
);
