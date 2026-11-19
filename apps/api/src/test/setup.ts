import { config as loadDotenv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll } from "vitest";
import { loadEnv, resetEnvCache } from "../config/env.js";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
loadDotenv({ path: path.join(apiRoot, ".env") });

beforeAll(() => {
  process.env.NODE_ENV = "test";
  process.env.WEB_ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:5173";
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@127.0.0.1:5432/ai_affiliate_suite?schema=public";
  process.env.SESSION_SECRET =
    process.env.SESSION_SECRET ??
    "test-session-secret-with-32-plus-characters!!";
  process.env.COOKIE_SECURE = "false";
  process.env.INITIAL_CREDITS = process.env.INITIAL_CREDITS ?? "100";
  process.env.STORAGE_PROVIDER = "local";
  process.env.PAYMENT_PROVIDER = "stub";
  process.env.AI_DEFAULT_TEXT_PROVIDER = "test";
  process.env.AI_DEFAULT_SPEECH_PROVIDER = "test";
  process.env.AI_DEFAULT_IMAGE_PROVIDER = "test";
  process.env.AI_DEFAULT_VOICE_TRAINING_PROVIDER = "test";
  process.env.VIDEO_RENDERER = "test";
  process.env.JOB_WORKER_ENABLED = "false";
  process.env.CREDIT_COST_WRITE_EMAIL = process.env.CREDIT_COST_WRITE_EMAIL ?? "1";
  process.env.CREDIT_COST_WRITE_DESCRIPTION =
    process.env.CREDIT_COST_WRITE_DESCRIPTION ?? "1";
  process.env.CREDIT_COST_WRITE_POST = process.env.CREDIT_COST_WRITE_POST ?? "1";
  process.env.CREDIT_COST_WRITE_HEADLINES =
    process.env.CREDIT_COST_WRITE_HEADLINES ?? "1";
  process.env.CREDIT_COST_WRITE_AD_COPY =
    process.env.CREDIT_COST_WRITE_AD_COPY ?? "1";
  process.env.CREDIT_COST_WRITE_REVIEW =
    process.env.CREDIT_COST_WRITE_REVIEW ?? "2";
  process.env.CREDIT_COST_INSTANT_PAGE =
    process.env.CREDIT_COST_INSTANT_PAGE ?? "2";
  process.env.CREDIT_COST_VOICE_TRAINING =
    process.env.CREDIT_COST_VOICE_TRAINING ?? "10";
  process.env.CREDIT_COST_VOICE_PREVIEW =
    process.env.CREDIT_COST_VOICE_PREVIEW ?? "1";
  process.env.CREDIT_COST_VIDEO_SCRIPT =
    process.env.CREDIT_COST_VIDEO_SCRIPT ?? "2";
  process.env.CREDIT_COST_SCENE_IMAGE =
    process.env.CREDIT_COST_SCENE_IMAGE ?? "2";
  process.env.CREDIT_COST_SCENE_AUDIO =
    process.env.CREDIT_COST_SCENE_AUDIO ?? "1";
  process.env.CREDIT_COST_VIDEO_RENDER =
    process.env.CREDIT_COST_VIDEO_RENDER ?? "5";
  process.env.CREDIT_COST_EMAIL_AI_ASSIST =
    process.env.CREDIT_COST_EMAIL_AI_ASSIST ?? "1";
  process.env.EMAIL_DELIVERY_PROVIDER =
    process.env.EMAIL_DELIVERY_PROVIDER ?? "mock";
  process.env.EMAIL_MARKETING_PROVIDER =
    process.env.EMAIL_MARKETING_PROVIDER ?? "mock";
  process.env.EMAIL_TRANSACTIONAL_PROVIDER =
    process.env.EMAIL_TRANSACTIONAL_PROVIDER ?? "mock";
  process.env.EMAIL_LIVE_DELIVERY_ENABLED =
    process.env.EMAIL_LIVE_DELIVERY_ENABLED ?? "false";
  resetEnvCache();
  loadEnv();
});
