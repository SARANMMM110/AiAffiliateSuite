import { Router } from "express";
import multer from "multer";
import {
  CloneVoiceVariantSchema,
  CreateBuiltInVoiceProfileSchema,
  CreateVoiceProfileSchema,
  SaveVoiceConfigurationSchema,
  UpdateVoiceProfileSchema,
  VoicePreviewSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { validationError } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";
import * as voiceService from "./voice.service.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
});

export const voicesRouter: Router = Router();

voicesRouter.use(requireAuth);

voicesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await voiceService.listVoices(req.user!.id));
  }),
);

voicesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = CreateVoiceProfileSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid voice payload", parsed.error.flatten());
    const data = await voiceService.createVoice(
      req.user!.id,
      parsed.data,
      req.ip,
    );
    sendSuccess(res, data, 201);
  }),
);

/** Built-in OpenAI voice (READY immediately — no training / cloning). */
voicesRouter.post(
  "/built-in",
  asyncHandler(async (req, res) => {
    const parsed = CreateBuiltInVoiceProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError(
        "Invalid built-in voice payload",
        parsed.error.flatten(),
      );
    }
    const data = await voiceService.createBuiltInVoice(
      req.user!.id,
      parsed.data,
      req.ip,
    );
    sendSuccess(res, data, 201);
  }),
);

voicesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await voiceService.getVoice(req.params.id!, req.user!.id, req.user!.role),
    );
  }),
);

voicesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const parsed = UpdateVoiceProfileSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid update", parsed.error.flatten());
    sendSuccess(
      res,
      await voiceService.updateVoice(
        req.params.id!,
        req.user!.id,
        req.user!.role,
        parsed.data,
      ),
    );
  }),
);

voicesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await voiceService.deleteVoice(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
    );
  }),
);

voicesRouter.post(
  "/:id/train",
  upload.single("sample"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw validationError("sample audio file is required");
    sendSuccess(
      res,
      await voiceService.attachSampleAndEnqueueTraining({
        voiceId: req.params.id!,
        userId: req.user!.id,
        role: req.user!.role,
        file: req.file,
      }),
      202,
    );
  }),
);

voicesRouter.get(
  "/:id/training-status",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await voiceService.getTrainingStatus(
        req.params.id!,
        req.user!.id,
        req.user!.role,
      ),
    );
  }),
);

voicesRouter.post(
  "/:id/preview",
  asyncHandler(async (req, res) => {
    const parsed = VoicePreviewSchema.safeParse(req.body);
    if (!parsed.success) throw validationError("Invalid preview", parsed.error.flatten());
    sendSuccess(
      res,
      await voiceService.enqueueVoicePreview({
        voiceId: req.params.id!,
        userId: req.user!.id,
        role: req.user!.role,
        body: parsed.data,
      }),
      202,
    );
  }),
);

voicesRouter.post(
  "/:id/configurations",
  asyncHandler(async (req, res) => {
    const parsed = SaveVoiceConfigurationSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError("Invalid configuration", parsed.error.flatten());
    }
    sendSuccess(
      res,
      await voiceService.saveVoiceConfiguration(
        req.params.id!,
        req.user!.id,
        req.user!.role,
        parsed.data,
      ),
      201,
    );
  }),
);

voicesRouter.post(
  "/:id/variants",
  asyncHandler(async (req, res) => {
    const parsed = CloneVoiceVariantSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError("Invalid voice variant payload", parsed.error.flatten());
    }
    sendSuccess(
      res,
      await voiceService.cloneVoiceVariant(
        req.params.id!,
        req.user!.id,
        req.user!.role,
        parsed.data,
      ),
      201,
    );
  }),
);
