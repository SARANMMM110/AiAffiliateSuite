import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_NAME: z.string().default("AI Affiliate Suite"),
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_URL: z.string().url().default("http://localhost:4000"),
  WEB_ORIGIN: z.string().url(),
  /** Public hostname for CNAME target (defaults from WEB_ORIGIN). */
  PLATFORM_HOSTNAME: z.string().optional(),
  /** Optional A-record IP shown in DNS guide. */
  SERVER_IP: z.string().optional(),
  /** Allow stub domain connect in non-production. */
  ALLOW_DOMAIN_FORCE_CONNECT: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  SESSION_COOKIE_NAME: z.string().default("aas_session"),
  CSRF_COOKIE_NAME: z.string().default("aas_csrf"),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(168),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  INITIAL_CREDITS: z.coerce.number().int().nonnegative().default(0),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
  STORAGE_LOCAL_ROOT: z.string().default("./.local-storage"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  AI_DEFAULT_TEXT_PROVIDER: z
    .enum(["stub", "openai", "anthropic", "test"])
    .default("stub"),
  AI_DEFAULT_SPEECH_PROVIDER: z
    .enum(["stub", "test", "elevenlabs", "openai", "openvoice"])
    .default("stub"),
  AI_DEFAULT_IMAGE_PROVIDER: z
    .enum(["stub", "test", "fal", "openai"])
    .default("stub"),
  AI_DEFAULT_VOICE_TRAINING_PROVIDER: z
    .enum(["stub", "test", "elevenlabs", "openvoice"])
    .default("stub"),
  /** Local OpenVoice HTTP engine (Phase 12). No cloud speech billing. */
  LOCAL_VOICE_ENGINE_URL: z.string().url().optional(),
  OPENVOICE_DEFAULT_LANGUAGE: z.string().default("EN"),
  OPENVOICE_DEFAULT_ACCENT: z.string().default("EN-US"),
  VIDEO_RENDERER: z.enum(["stub", "test", "ffmpeg", "creatomate"]).default("stub"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_TTS_MODEL: z.string().default("tts-1"),
  OPENAI_TTS_VOICE: z.string().default("alloy"),
  /** GPT Image model for /v1/images/generations (gpt-image-1 shut down Oct 2026). */
  OPENAI_IMAGE_MODEL: z.string().default("gpt-image-2.5-flare"),
  ANTHROPIC_API_KEY: z.string().optional(),
  /** Claude text model. Default is Sonnet 5.5 for this deployment. */
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5-5"),
  ANTHROPIC_API_VERSION: z.string().default("2026-10-21"),
  ANTHROPIC_EFFORT: z
    .enum(["low", "medium", "high", "xhigh", "max"])
    .default("medium"),
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_TTS_MODEL: z.string().default("eleven_multilingual_v2"),
  FAL_KEY: z.string().optional(),
  FAL_IMAGE_MODEL: z.string().default("fal-ai/flux/schnell"),
  CREATOMATE_API_KEY: z.string().optional(),
  FFMPEG_PATH: z.string().default("ffmpeg"),
  /** Soft ceiling for each FFmpeg/ffprobe child process (ms). 0 disables. */
  FFMPEG_RENDER_TIMEOUT_MS: z.coerce.number().int().nonnegative().default(300_000),
  JOB_WORKER_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  JOB_WORKER_POLL_MS: z.coerce.number().int().positive().default(1500),
  /**
   * RUNNING jobs with lockedAt older than this are re-queued for another worker.
   * Prevents permanently stuck jobs after a worker crash. Does not change maxAttempts.
   */
  JOB_LOCK_TTL_MS: z.coerce.number().int().positive().default(900_000),
  /** Configurable placeholder costs — not final commercial pricing. */
  CREDIT_COST_WRITE_EMAIL: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_WRITE_DESCRIPTION: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_WRITE_POST: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_WRITE_HEADLINES: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_WRITE_AD_COPY: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_WRITE_REVIEW: z.coerce.number().int().nonnegative().default(2),
  CREDIT_COST_INSTANT_PAGE: z.coerce.number().int().nonnegative().default(2),
  CREDIT_COST_VOICE_TRAINING: z.coerce.number().int().nonnegative().default(10),
  CREDIT_COST_VOICE_PREVIEW: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_VIDEO_SCRIPT: z.coerce.number().int().nonnegative().default(2),
  CREDIT_COST_SCENE_IMAGE: z.coerce.number().int().nonnegative().default(2),
  CREDIT_COST_SCENE_AUDIO: z.coerce.number().int().nonnegative().default(1),
  CREDIT_COST_VIDEO_RENDER: z.coerce.number().int().nonnegative().default(5),
  /** AI email marketing assist — additive; does not change existing Write Email cost. */
  CREDIT_COST_EMAIL_AI_ASSIST: z.coerce.number().int().nonnegative().default(1),
  EMAIL_DELIVERY_PROVIDER: z.enum(["mock", "smtp"]).default("mock"),
  EMAIL_LIVE_DELIVERY_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  EMAIL_MARKETING_PROVIDER: z.enum(["mock", "smtp"]).default("mock"),
  EMAIL_TRANSACTIONAL_PROVIDER: z.enum(["mock", "smtp"]).default("mock"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM_EMAIL: z.string().optional(),
  SMTP_FROM_NAME: z.string().optional(),
  EMAIL_WEBHOOK_SECRET: z.string().optional(),
  PUBLIC_EMAIL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  EMAIL_BUSINESS_ADDRESS: z.string().optional(),
  PRODUCT_FETCH_TIMEOUT_MS: z.coerce.number().int().positive().default(12_000),
  PRODUCT_FETCH_MAX_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(1_500_000),
  PAYMENT_PROVIDER: z.enum(["stub", "stripe"]).default("stub"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  /**
   * Opt-in for gated paid/live provider tests. Never set in production.
   * Values: unset/false = skip live network calls; "1" = allow live test bodies.
   */
  RUN_LIVE_AI_TESTS: z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((v) => v === "true" || v === "1"),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

function productionTestProviderErrors(data: z.infer<typeof EnvSchema>): string[] {
  if (data.NODE_ENV !== "production") return [];
  const blocked: Array<[string, string]> = [
    ["AI_DEFAULT_TEXT_PROVIDER", data.AI_DEFAULT_TEXT_PROVIDER],
    ["AI_DEFAULT_SPEECH_PROVIDER", data.AI_DEFAULT_SPEECH_PROVIDER],
    ["AI_DEFAULT_IMAGE_PROVIDER", data.AI_DEFAULT_IMAGE_PROVIDER],
    ["AI_DEFAULT_VOICE_TRAINING_PROVIDER", data.AI_DEFAULT_VOICE_TRAINING_PROVIDER],
    ["VIDEO_RENDERER", data.VIDEO_RENDERER],
  ];
  return blocked
    .filter(([, value]) => value === "test")
    .map(
      ([name]) =>
        `${name}: ${name}=test is not allowed when NODE_ENV=production`,
    );
}

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  const productionErrors = productionTestProviderErrors(parsed.data);
  if (productionErrors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n${productionErrors.join("\n")}`,
    );
  }
  cached = parsed.data;
  return parsed.data;
}

export function env(): Env {
  if (!cached) {
    return loadEnv();
  }
  return cached;
}

export function resetEnvCache(): void {
  cached = null;
}
