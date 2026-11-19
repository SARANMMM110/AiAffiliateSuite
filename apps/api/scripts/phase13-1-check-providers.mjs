/**
 * Sanitized provider check — prints no secrets.
 * Prefer file values from apps/api/.env (override=true) so leftover shell
 * AI_DEFAULT_*=test from prior vitest sessions cannot mask OpenVoice settings.
 */
import dotenv from "dotenv";
import { resolve } from "node:path";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: true });

const speech = process.env.AI_DEFAULT_SPEECH_PROVIDER ?? "(unset)";
const training = process.env.AI_DEFAULT_VOICE_TRAINING_PROVIDER ?? "(unset)";
const engineUrl = process.env.LOCAL_VOICE_ENGINE_URL ?? "(unset)";
const text = process.env.AI_DEFAULT_TEXT_PROVIDER ?? "(unset)";
const image = process.env.AI_DEFAULT_IMAGE_PROVIDER ?? "(unset)";
const renderer = process.env.VIDEO_RENDERER ?? "(unset)";

console.log(
  JSON.stringify(
    {
      AI_DEFAULT_SPEECH_PROVIDER: speech,
      AI_DEFAULT_VOICE_TRAINING_PROVIDER: training,
      LOCAL_VOICE_ENGINE_URL: engineUrl,
      AI_DEFAULT_TEXT_PROVIDER: text,
      AI_DEFAULT_IMAGE_PROVIDER: image,
      VIDEO_RENDERER: renderer,
      openvoiceConfigured:
        speech === "openvoice" &&
        training === "openvoice" &&
        (engineUrl.includes("127.0.0.1:8095") ||
          engineUrl.includes("localhost:8095")),
    },
    null,
    2,
  ),
);
