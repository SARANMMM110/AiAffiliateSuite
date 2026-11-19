import "dotenv/config";
import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { createStorageProvider } from "./services/storage/index.js";
import { createAIRegistry } from "./services/ai/registry.js";
import { createPaymentProvider } from "./services/payments/index.js";
import { createVideoRenderer } from "./services/rendering/index.js";
import {
  startJobWorker,
  stopJobWorker,
} from "./services/jobs/worker.js";

async function waitForDatabase(attempts = 20, delayMs = 1500) {
  const { prisma } = await import("./database/prisma.js");
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      if (attempt > 1) {
        console.info(`[api] database ready after ${attempt} attempt(s)`);
      }
      return;
    } catch (err) {
      lastError = err;
      console.warn(
        `[api] waiting for database (${attempt}/${attempts})…`,
        err instanceof Error ? err.message : err,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Database unavailable");
}

async function main() {
  const cfg = loadEnv();
  // Touch abstractions so misconfiguration fails at boot.
  createStorageProvider();
  createAIRegistry();
  createPaymentProvider();
  createVideoRenderer();

  // MySQL (XAMPP) may lag behind `npm run dev` — retry instead of dying once.
  await waitForDatabase();

  const { seedPlans } = await import("./modules/plans/plans.service.js");
  await seedPlans();

  const app = createApp();
  const server = app.listen(cfg.API_PORT, cfg.API_HOST, () => {
    console.info(
      `[api] ${cfg.APP_NAME} listening on http://${cfg.API_HOST}:${cfg.API_PORT}`,
    );
    // When false, run `pnpm --filter @aas/api worker` as a separate process.
    startJobWorker();
  });

  const shutdown = (signal: string) => {
    console.info(`[api] received ${signal}; shutting down`);
    stopJobWorker();
    server.close((err) => {
      if (err) {
        console.error("[api] shutdown error", err);
        process.exit(1);
      }
      process.exit(0);
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("[api] Failed to start", err);
  process.exit(1);
});
