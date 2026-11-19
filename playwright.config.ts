import { defineConfig, devices } from "@playwright/test";

const webPort = Number(process.env.E2E_WEB_PORT ?? 5173);
const apiPort = Number(process.env.E2E_API_PORT ?? 4000);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "pnpm --filter @aas/api dev",
      url: `http://127.0.0.1:${apiPort}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        ...process.env,
        // Avoid false failures when serial E2E suites share one API process.
        RATE_LIMIT_MAX: "5000",
        AUTH_RATE_LIMIT_MAX: "500",
        PUBLIC_EMAIL_RATE_LIMIT_MAX: "500",
        // Force deterministic adapters — never inherit local paid OpenAI defaults for E2E.
        AI_DEFAULT_TEXT_PROVIDER: "test",
        AI_DEFAULT_SPEECH_PROVIDER: "test",
        AI_DEFAULT_IMAGE_PROVIDER: "test",
        AI_DEFAULT_VOICE_TRAINING_PROVIDER: "test",
        EMAIL_LIVE_DELIVERY_ENABLED: "false",
        EMAIL_DELIVERY_PROVIDER: "mock",
        EMAIL_MARKETING_PROVIDER: "mock",
        EMAIL_TRANSACTIONAL_PROVIDER: "mock",
        RUN_LIVE_AI_TESTS: "false",
        // Keep FFmpeg path for real local render validation without paid AI.
        VIDEO_RENDERER: process.env.E2E_VIDEO_RENDERER ?? "ffmpeg",
      },
    },
    {
      command: "pnpm --filter @aas/web exec vite --host 127.0.0.1 --port 5173",
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
