/**
 * Standalone background job worker process.
 *
 * Staging/production topology may run this separately from the HTTP API:
 *   JOB_WORKER_ENABLED=true  pnpm --filter @aas/api worker
 *
 * When using a dedicated worker, set JOB_WORKER_ENABLED=false on the API process
 * to avoid duplicate pollers against the same database.
 */
import "dotenv/config";
import { loadEnv } from "./config/env.js";
import { createStorageProvider } from "./services/storage/index.js";
import { createAIRegistry } from "./services/ai/registry.js";
import { createVideoRenderer } from "./services/rendering/index.js";
import {
  startJobWorker,
  stopJobWorker,
} from "./services/jobs/worker.js";

async function main() {
  process.env.JOB_WORKER_ENABLED = "true";
  const cfg = loadEnv();

  createStorageProvider();
  createAIRegistry();
  createVideoRenderer();

  console.info(
    `[worker] ${cfg.APP_NAME} job worker starting (poll ${cfg.JOB_WORKER_POLL_MS}ms)`,
  );
  startJobWorker();

  const shutdown = (signal: string) => {
    console.info(`[worker] received ${signal}; stopping poller`);
    stopJobWorker();
    process.exit(0);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("[worker] Failed to start", err);
  process.exit(1);
});
