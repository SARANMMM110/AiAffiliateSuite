import { describe, expect, it } from "vitest";
import { loadEnv, resetEnvCache } from "./env.js";

describe("env validation", () => {
  it("rejects missing session secret", () => {
    resetEnvCache();
    expect(() =>
      loadEnv({
        ...process.env,
        WEB_ORIGIN: "http://localhost:5173",
        DATABASE_URL: "postgresql://localhost/db",
        SESSION_SECRET: "short",
      }),
    ).toThrow(/SESSION_SECRET/);
  });

  it("loads a valid configuration", () => {
    resetEnvCache();
    const cfg = loadEnv({
      ...process.env,
      WEB_ORIGIN: "http://localhost:5173",
      DATABASE_URL: "postgresql://localhost/db",
      SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
      INITIAL_CREDITS: "0",
    });
    expect(cfg.WEB_ORIGIN).toBe("http://localhost:5173");
    expect(cfg.INITIAL_CREDITS).toBe(0);
  });

  it("rejects test AI/renderer providers in production", () => {
    resetEnvCache();
    expect(() =>
      loadEnv({
        ...process.env,
        NODE_ENV: "production",
        WEB_ORIGIN: "https://app.example.com",
        DATABASE_URL: "postgresql://localhost/db",
        SESSION_SECRET: "abcdefghijklmnopqrstuvwxyz012345",
        AI_DEFAULT_TEXT_PROVIDER: "test",
        VIDEO_RENDERER: "ffmpeg",
      }),
    ).toThrow(/AI_DEFAULT_TEXT_PROVIDER=test is not allowed/);
  });
});
