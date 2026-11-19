import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { generateToken } from "../utils/crypto.js";
import { forbidden } from "../utils/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function issueCsrfCookie(res: Response): string {
  const token = generateToken(24);
  const cfg = env();
  res.cookie(cfg.CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: cfg.COOKIE_SECURE,
    path: "/",
  });
  return token;
}

export function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method)) {
    // Keep a readable CSRF cookie available after session restore / tab reopen.
    const cfg = env();
    if (!req.cookies?.[cfg.CSRF_COOKIE_NAME]) {
      issueCsrfCookie(res);
    }
    next();
    return;
  }

  // Allow unauthenticated auth bootstrap without prior CSRF cookie.
  const openAuthPaths = new Set([
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
  ]);
  if (
    openAuthPaths.has(req.path) ||
    req.path.startsWith("/api/auth/invite/")
  ) {
    next();
    return;
  }

  // Public email subscribe / unsubscribe / webhooks are rate-limited separately
  // and may be called without an authenticated CSRF session.
  if (req.path.startsWith("/api/public/email/")) {
    next();
    return;
  }

  const cfg = env();
  const cookieToken = req.cookies?.[cfg.CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.header("x-csrf-token") ?? undefined;

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    next(forbidden("Invalid CSRF token"));
    return;
  }

  next();
}
