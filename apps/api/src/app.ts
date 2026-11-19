import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { loadSession } from "./middleware/auth.js";
import { csrfProtection } from "./middleware/csrf.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { requestId } from "./middleware/requestId.js";
import { apiRouter } from "./routes/index.js";
import { asyncHandler } from "./middleware/asyncHandler.js";

/** Redact bearer unsubscribe / tracking tokens from access logs. */
function redactSensitivePath(url: string): string {
  return url
    .replace(
      /(\/api\/public\/email\/unsubscribe\/)[^/?#]+/gi,
      "$1[redacted]",
    )
    .replace(
      /(\/api\/public\/email\/t\/(?:open|click)\/)[^/?#.]+/gi,
      "$1[redacted]",
    );
}

export function createApp(): Express {
  const cfg = env();
  const app: Express = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(requestId);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  const localDevOrigins = new Set([
    cfg.WEB_ORIGIN,
    "http://127.0.0.1:5173",
    "http://localhost:5173",
  ]);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || localDevOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, cfg.WEB_ORIGIN === origin);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  morgan.token("redacted-url", (req) => {
    const url =
      ("originalUrl" in req && typeof req.originalUrl === "string"
        ? req.originalUrl
        : null) ||
      req.url ||
      "";
    return redactSensitivePath(url);
  });
  app.use(
    morgan(
      cfg.NODE_ENV === "test"
        ? "tiny"
        : ":method :redacted-url :status :response-time ms",
      {
        skip: () => cfg.NODE_ENV === "test",
      },
    ),
  );

  // Keep production rate limits; skip in automated test runs so suites stay deterministic.
  // Development uses a much higher API ceiling so studio pages (many parallel fetches)
  // do not trip 429s during normal local use.
  if (cfg.NODE_ENV !== "test") {
    const apiMax =
      cfg.NODE_ENV === "development"
        ? Math.max(cfg.RATE_LIMIT_MAX, 5_000)
        : cfg.RATE_LIMIT_MAX;

    app.use(
      rateLimit({
        windowMs: cfg.RATE_LIMIT_WINDOW_MS,
        max: apiMax,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );

    // Strict auth limiter only on credential endpoints — not /api/auth/me.
    const authAttemptLimiter = rateLimit({
      windowMs: cfg.RATE_LIMIT_WINDOW_MS,
      max: cfg.AUTH_RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many authentication attempts",
        },
      },
    });
    app.use("/api/auth/login", authAttemptLimiter);
    app.use("/api/auth/register", authAttemptLimiter);
    app.use("/api/auth/forgot-password", authAttemptLimiter);
    app.use("/api/auth/reset-password", authAttemptLimiter);

    app.use(
      "/api/public/email",
      rateLimit({
        windowMs: cfg.RATE_LIMIT_WINDOW_MS,
        max: cfg.PUBLIC_EMAIL_RATE_LIMIT_MAX,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: "Too many email subscription attempts",
          },
        },
      }),
    );
  }

  app.use(
    asyncHandler(async (req, res, next) => {
      await loadSession(req, res, next);
    }),
  );
  app.use(csrfProtection);

  app.use("/api", apiRouter);

  // Always return JSON for unknown /api routes — never Express HTML 404 pages.
  app.use("/api", (req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: `No route for ${req.method} ${req.originalUrl}`,
      },
    });
  });

  app.use(errorHandler);
  return app;
}
