import { env } from "../../config/env.js";
import {
  processVoicePreviewJob,
  processVoiceTrainingJob,
} from "../../modules/voices/voice.service.js";
import {
  processBatchSceneAssets,
  processProductAnalysis,
  processSceneAudio,
  processSceneImage,
  processScriptGeneration,
  processVideoRender,
} from "../../modules/videos/video.service.js";
import { processEmailSendJob } from "../../modules/email/delivery.service.js";
import {
  dispatchDueScheduledCampaigns,
  processCampaignDispatch,
} from "../../modules/email/campaigns.service.js";
import {
  processAutomationStep,
  processDueAutomationWaits,
} from "../../modules/email/automations.service.js";
import {
  claimNextJob,
  completeJob,
  failJob,
  newWorkerId,
  reclaimStaleRunningJobs,
  updateJobProgress,
} from "./job.service.js";

let timer: NodeJS.Timeout | null = null;
const workerId = newWorkerId();
let scheduleTick = 0;

async function handleJob(job: Awaited<ReturnType<typeof claimNextJob>>) {
  if (!job) return;
  const payload = (job.payload ?? {}) as Record<string, unknown>;

  try {
    let result: unknown = {};
    switch (job.type) {
      case "VOICE_TRAINING":
        result = await processVoiceTrainingJob({
          voiceProfileId: String(payload.voiceProfileId),
          trainingJobId: String(payload.trainingJobId),
          sampleStorageKey: String(payload.sampleStorageKey),
          debitTransactionId: (payload.debitTransactionId as string) ?? null,
          creditCost: Number(payload.creditCost ?? 0),
        });
        break;
      case "VOICE_PREVIEW":
        result = await processVoicePreviewJob({
          voiceProfileId: String(payload.voiceProfileId),
          text: String(payload.text),
          providerVoiceId: String(payload.providerVoiceId),
          debitTransactionId: (payload.debitTransactionId as string) ?? null,
          creditCost: Number(payload.creditCost ?? 0),
          userId: job.userId,
          settings: (payload.settings as
            | import("@aas/shared").VoiceQualityControls
            | undefined) ?? undefined,
        });
        break;
      case "PRODUCT_ANALYSIS":
        result = await processProductAnalysis(String(payload.videoProjectId));
        break;
      case "SCRIPT_GENERATION":
        result = await processScriptGeneration({
          videoProjectId: String(payload.videoProjectId),
          debitTransactionId: (payload.debitTransactionId as string) ?? null,
          creditCost: Number(payload.creditCost ?? 0),
        });
        break;
      case "SCENE_IMAGE":
        result = await processSceneImage({
          videoProjectId: String(payload.videoProjectId),
          sceneId: String(payload.sceneId),
          debitTransactionId: (payload.debitTransactionId as string) ?? null,
          creditCost: Number(payload.creditCost ?? 0),
        });
        break;
      case "SCENE_AUDIO":
        result = await processSceneAudio({
          videoProjectId: String(payload.videoProjectId),
          sceneId: String(payload.sceneId),
          debitTransactionId: (payload.debitTransactionId as string) ?? null,
          creditCost: Number(payload.creditCost ?? 0),
        });
        break;
      case "BATCH_SCENE_ASSETS":
        result = await processBatchSceneAssets(
          {
            videoProjectId: String(payload.videoProjectId),
            sceneIds: (payload.sceneIds as string[]) ?? [],
          },
          async (progress) => {
            await updateJobProgress(job.id, progress);
          },
        );
        break;
      case "VIDEO_RENDER":
        result = await processVideoRender({
          videoProjectId: String(payload.videoProjectId),
          renderId: String(payload.renderId),
          debitTransactionId: (payload.debitTransactionId as string) ?? null,
          creditCost: Number(payload.creditCost ?? 0),
        });
        break;
      case "EMAIL_SEND": {
        result = await processEmailSendJob({
          deliveryId: String(payload.deliveryId),
          fromName: payload.fromName ? String(payload.fromName) : undefined,
          fromEmail: payload.fromEmail ? String(payload.fromEmail) : undefined,
          replyTo: payload.replyTo ? String(payload.replyTo) : undefined,
        });
        break;
      }
      case "EMAIL_CAMPAIGN_DISPATCH":
        result = await processCampaignDispatch(String(payload.campaignId));
        break;
      case "EMAIL_AUTOMATION_STEP": {
        if (payload.notBefore) {
          const notBefore = new Date(String(payload.notBefore));
          if (notBefore.getTime() > Date.now()) {
            // Do not burn retries; due-wait scanner will re-enqueue.
            result = { deferred: true, notBefore: notBefore.toISOString() };
            break;
          }
        }
        result = await processAutomationStep(String(payload.enrollmentId));
        break;
      }
      default:
        throw new Error(`Unhandled job type: ${job.type}`);
    }
    await completeJob(job.id, result as object);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Job failed";
    const retryable =
      job.type === "EMAIL_SEND" && !/permanent|disabled|Suppressed|Invalid/i.test(message);
    await failJob(job.id, message, retryable);
  }
}

async function tick() {
  try {
    scheduleTick += 1;
    // Due schedules: every tick so near-term “Schedule for Later” fires quickly.
    await dispatchDueScheduledCampaigns();
    if (scheduleTick % 10 === 0) {
      await processDueAutomationWaits();
    }
    // Periodically reclaim abandoned RUNNING jobs (every ~10 ticks).
    if (scheduleTick % 10 === 1) {
      const reclaimed = await reclaimStaleRunningJobs(env().JOB_LOCK_TTL_MS);
      if (reclaimed > 0) {
        console.warn(`[jobs] reclaimed ${reclaimed} stale RUNNING job(s)`);
      }
    }
    const job = await claimNextJob(workerId);
    if (job) await handleJob(job);
  } catch (err) {
    console.error("[jobs] worker tick failed", err);
  }
}

export function startJobWorker() {
  const cfg = env();
  if (!cfg.JOB_WORKER_ENABLED) {
    console.info("[jobs] worker disabled");
    return;
  }
  if (timer) return;
  console.info(`[jobs] worker ${workerId} polling every ${cfg.JOB_WORKER_POLL_MS}ms`);
  timer = setInterval(() => {
    void tick();
  }, cfg.JOB_WORKER_POLL_MS);
  void tick();
}

export function stopJobWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

/** Process queued jobs synchronously — used by tests. */
export async function drainJobs(max = 20) {
  for (let i = 0; i < max; i += 1) {
    const job = await claimNextJob(`test-${workerId}`);
    if (!job) return i;
    await handleJob(job);
  }
  return max;
}
