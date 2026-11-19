import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { usersRouter } from "../modules/users/users.routes.js";
import { creditsRouter } from "../modules/credits/credits.routes.js";
import { projectsRouter } from "../modules/projects/projects.routes.js";
import { pagesRouter } from "../modules/pages/pages.routes.js";
import { publicPagesRouter } from "../modules/pages/public-pages.routes.js";
import { wordpressRouter } from "../modules/wordpress/wordpress.routes.js";
import {
  bonusesRouter,
  publicBonusesRouter,
} from "../modules/bonuses/bonuses.routes.js";
import { writesRouter } from "../modules/writes/writes.routes.js";
import { uploadsRouter } from "../modules/uploads/uploads.routes.js";
import { voicesRouter } from "../modules/voices/voices.routes.js";
import { videosRouter } from "../modules/videos/videos.routes.js";
import { publicMediaRouter } from "../modules/media/public-media.routes.js";
import {
  emailRouter,
  publicEmailRouter,
} from "../modules/email/email.routes.js";
import { thumbnailsRouter } from "../modules/thumbnails/thumbnails.routes.js";
import { adminRouter } from "../modules/admin/admin.routes.js";
import { campaignsRouter } from "../modules/campaigns/campaigns.routes.js";
import { plansRouter } from "../modules/plans/plans.routes.js";
import { agencyRouter } from "../modules/agency/agency.routes.js";
import { whitelabelRouter } from "../modules/whitelabel/whitelabel.routes.js";
import { getAccessRequestEmail } from "../modules/platform-settings/platform-settings.service.js";
import { sendSuccess } from "../utils/response.js";
import { env } from "../config/env.js";
import { prisma } from "../database/prisma.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

export const apiRouter: Router = Router();

/** Liveness — process is up. Does not depend on optional AI/email providers. */
apiRouter.get("/health", (_req, res) => {
  sendSuccess(res, {
    status: "ok",
    service: env().APP_NAME,
    version: "0.3.0",
    time: new Date().toISOString(),
  });
});

/**
 * Readiness — required dependencies for serving traffic.
 * Returns 503 when the database is unreachable. Does not probe paid AI providers.
 */
apiRouter.get("/ready", async (_req, res) => {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, {
      status: "ready",
      service: env().APP_NAME,
      checks: {
        database: "ok",
        latencyMs: Date.now() - started,
      },
      time: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      success: false,
      error: {
        code: "NOT_READY",
        message: "Required dependency unavailable",
      },
    });
  }
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/users", usersRouter);
apiRouter.use("/credits", creditsRouter);
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/pages", pagesRouter);
apiRouter.use("/public/pages", publicPagesRouter);
apiRouter.use("/wordpress", wordpressRouter);
apiRouter.use("/bonuses", bonusesRouter);
apiRouter.use("/public/bonuses", publicBonusesRouter);
apiRouter.use("/public/media", publicMediaRouter);
apiRouter.use("/public/email", publicEmailRouter);
apiRouter.use("/writes", writesRouter);
apiRouter.use("/voices", voicesRouter);
apiRouter.use("/videos", videosRouter);
apiRouter.use("/uploads", uploadsRouter);
apiRouter.use("/email", emailRouter);
apiRouter.use("/thumbnails", thumbnailsRouter);
apiRouter.use("/campaigns", campaignsRouter);
apiRouter.use("/plans", plansRouter);
apiRouter.use("/agency", agencyRouter);
apiRouter.use("/whitelabel", whitelabelRouter);
apiRouter.use("/admin", adminRouter);

apiRouter.get(
  "/public/access-request-email",
  asyncHandler(async (_req, res) => {
    const email = await getAccessRequestEmail();
    sendSuccess(res, { email });
  }),
);
