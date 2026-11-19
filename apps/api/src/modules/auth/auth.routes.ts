import { Router } from "express";
import {
  ForgotPasswordSchema,
  LoginSchema,
  RegisterSchema,
  ResetPasswordSchema,
} from "@aas/shared";
import { env } from "../../config/env.js";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { loadSession, requireAuth } from "../../middleware/auth.js";
import { issueCsrfCookie } from "../../middleware/csrf.js";
import { sendSuccess } from "../../utils/response.js";
import * as authService from "./auth.service.js";

export const authRouter: Router = Router();

authRouter.get(
  "/invite/:token",
  asyncHandler(async (req, res) => {
    const preview = await authService.previewInvite(String(req.params.token ?? ""));
    sendSuccess(res, { invite: preview });
  }),
);

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const input = RegisterSchema.parse(req.body);
    const user = await authService.registerUser(input, req, res);
    sendSuccess(res, { user }, 201);
  }),
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = LoginSchema.parse(req.body);
    const user = await authService.loginUser(input, req, res);
    sendSuccess(res, { user });
  }),
);

authRouter.post(
  "/logout",
  loadSession,
  requireAuth,
  asyncHandler(async (req, res) => {
    await authService.logoutUser(req, res);
    sendSuccess(res, { loggedOut: true });
  }),
);

authRouter.get(
  "/me",
  loadSession,
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await authService.getCurrentUser(req);
    // Only mint CSRF when missing — rotating on every /me races in-flight POSTs.
    const cfg = env();
    if (!req.cookies?.[cfg.CSRF_COOKIE_NAME]) {
      issueCsrfCookie(res);
    }
    sendSuccess(res, { user });
  }),
);

authRouter.post(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const input = ForgotPasswordSchema.parse(req.body);
    const result = await authService.requestPasswordReset(input);
    sendSuccess(res, result);
  }),
);

authRouter.post(
  "/reset-password",
  asyncHandler(async (req, res) => {
    const input = ResetPasswordSchema.parse(req.body);
    const result = await authService.resetPassword(input);
    sendSuccess(res, result);
  }),
);
