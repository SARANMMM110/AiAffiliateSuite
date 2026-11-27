import { Router } from "express";
import { UpdateAiKeysSchema, UpdateProfileSchema } from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { prisma } from "../../database/prisma.js";
import {
  getUserOpenAIApiKeyStatus,
  updateUserOpenAIApiKey,
} from "../../services/ai/byok.js";
import { sendSuccess } from "../../utils/response.js";

export const usersRouter: Router = Router();

usersRouter.use(requireAuth);

usersRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    sendSuccess(res, {
      user: {
        ...user,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
    });
  }),
);

usersRouter.patch(
  "/me",
  asyncHandler(async (req, res) => {
    const input = UpdateProfileSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        fullName:
          input.fullName === undefined ? undefined : input.fullName,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    sendSuccess(res, {
      user: {
        ...user,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
    });
  }),
);

usersRouter.get(
  "/me/ai-keys",
  asyncHandler(async (req, res) => {
    const status = await getUserOpenAIApiKeyStatus(req.user!.id);
    sendSuccess(res, { aiKeys: status });
  }),
);

usersRouter.put(
  "/me/ai-keys",
  asyncHandler(async (req, res) => {
    const input = UpdateAiKeysSchema.parse(req.body);
    const status = await updateUserOpenAIApiKey(
      req.user!.id,
      input.openaiApiKey,
    );
    sendSuccess(res, { aiKeys: status });
  }),
);
