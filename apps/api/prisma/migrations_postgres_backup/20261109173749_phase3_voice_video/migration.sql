-- CreateEnum
CREATE TYPE "VoiceProfileStatus" AS ENUM ('DRAFT', 'TRAINING', 'READY', 'FAILED', 'DELETED');

-- CreateEnum
CREATE TYPE "VoiceTrainingStatus" AS ENUM ('PENDING', 'UPLOADING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VideoType" AS ENUM ('SALES', 'PRODUCT_PROMOTION', 'EXPLAINER');

-- CreateEnum
CREATE TYPE "ScriptStyle" AS ENUM ('EASY', 'PROFESSIONAL', 'CONVERSATIONAL', 'PERSUASIVE');

-- CreateEnum
CREATE TYPE "VideoAspectRatio" AS ENUM ('LANDSCAPE_16_9');

-- CreateEnum
CREATE TYPE "VideoProjectStatus" AS ENUM ('DRAFT', 'ANALYZING', 'SCRIPT_READY', 'SCENES_READY', 'GENERATING_ASSETS', 'READY_TO_RENDER', 'RENDERING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "BackgroundJobType" AS ENUM ('PRODUCT_ANALYSIS', 'SCRIPT_GENERATION', 'SCENE_IMAGE', 'SCENE_AUDIO', 'BATCH_SCENE_ASSETS', 'VIDEO_RENDER', 'VOICE_TRAINING', 'VOICE_PREVIEW');

-- CreateEnum
CREATE TYPE "BackgroundJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "VoiceProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "VoiceProfileStatus" NOT NULL DEFAULT 'DRAFT',
    "providerKey" TEXT NOT NULL DEFAULT 'stub',
    "providerVoiceId" TEXT,
    "consentAcceptedAt" TIMESTAMP(3) NOT NULL,
    "consentStatement" TEXT NOT NULL,
    "consentIp" TEXT,
    "lastTrainedAt" TIMESTAMP(3),
    "sampleAssetId" UUID,
    "previewAssetId" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VoiceProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoiceTrainingJob" (
    "id" UUID NOT NULL,
    "voiceProfileId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "VoiceTrainingStatus" NOT NULL DEFAULT 'PENDING',
    "providerKey" TEXT NOT NULL,
    "providerJobId" TEXT,
    "sampleAssetId" UUID,
    "errorMessage" TEXT,
    "creditTransactionId" UUID,
    "backgroundJobId" UUID,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VoiceTrainingJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VideoProject" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "productUrl" TEXT NOT NULL,
    "productName" TEXT,
    "productSummary" TEXT,
    "extractionNotes" TEXT,
    "videoType" "VideoType" NOT NULL DEFAULT 'PRODUCT_PROMOTION',
    "scriptStyle" "ScriptStyle" NOT NULL DEFAULT 'CONVERSATIONAL',
    "aspectRatio" "VideoAspectRatio" NOT NULL DEFAULT 'LANDSCAPE_16_9',
    "status" "VideoProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "script" TEXT,
    "voiceProfileId" UUID,
    "renderAssetId" UUID,
    "renderDurationSec" DOUBLE PRECISION,
    "renderWidth" INTEGER,
    "renderHeight" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VideoProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VideoScene" (
    "id" UUID NOT NULL,
    "videoProjectId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "narrationText" TEXT NOT NULL DEFAULT '',
    "imagePrompt" TEXT NOT NULL DEFAULT '',
    "imageAssetId" UUID,
    "audioAssetId" UUID,
    "referenceAssetId" UUID,
    "durationSec" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VideoScene_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VideoRender" (
    "id" UUID NOT NULL,
    "videoProjectId" UUID NOT NULL,
    "status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',
    "rendererKey" TEXT NOT NULL,
    "outputAssetId" UUID,
    "errorMessage" TEXT,
    "creditTransactionId" UUID,
    "backgroundJobId" UUID,
    "width" INTEGER,
    "height" INTEGER,
    "durationSec" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VideoRender_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackgroundJob" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "BackgroundJobType" NOT NULL,
    "status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "idempotencyKey" TEXT,
    "resourceType" TEXT,
    "resourceId" UUID,
    "payload" JSONB,
    "result" JSONB,
    "errorMessage" TEXT,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VoiceProfile_userId_updatedAt_idx" ON "VoiceProfile"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "VoiceProfile_status_idx" ON "VoiceProfile"("status");

-- CreateIndex
CREATE INDEX "VoiceTrainingJob_voiceProfileId_createdAt_idx" ON "VoiceTrainingJob"("voiceProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "VoiceTrainingJob_userId_createdAt_idx" ON "VoiceTrainingJob"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "VoiceTrainingJob_status_idx" ON "VoiceTrainingJob"("status");

-- CreateIndex
CREATE INDEX "VideoProject_userId_updatedAt_idx" ON "VideoProject"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "VideoProject_status_idx" ON "VideoProject"("status");

-- CreateIndex
CREATE INDEX "VideoScene_videoProjectId_idx" ON "VideoScene"("videoProjectId");

-- CreateIndex
CREATE UNIQUE INDEX "VideoScene_videoProjectId_order_key" ON "VideoScene"("videoProjectId", "order");

-- CreateIndex
CREATE INDEX "VideoRender_videoProjectId_createdAt_idx" ON "VideoRender"("videoProjectId", "createdAt");

-- CreateIndex
CREATE INDEX "VideoRender_status_idx" ON "VideoRender"("status");

-- CreateIndex
CREATE INDEX "BackgroundJob_status_createdAt_idx" ON "BackgroundJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BackgroundJob_userId_createdAt_idx" ON "BackgroundJob"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BackgroundJob_resourceType_resourceId_idx" ON "BackgroundJob"("resourceType", "resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "BackgroundJob_idempotencyKey_key" ON "BackgroundJob"("idempotencyKey");

-- AddForeignKey
ALTER TABLE "VoiceProfile" ADD CONSTRAINT "VoiceProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoiceTrainingJob" ADD CONSTRAINT "VoiceTrainingJob_voiceProfileId_fkey" FOREIGN KEY ("voiceProfileId") REFERENCES "VoiceProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoProject" ADD CONSTRAINT "VideoProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoProject" ADD CONSTRAINT "VideoProject_voiceProfileId_fkey" FOREIGN KEY ("voiceProfileId") REFERENCES "VoiceProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoScene" ADD CONSTRAINT "VideoScene_videoProjectId_fkey" FOREIGN KEY ("videoProjectId") REFERENCES "VideoProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoRender" ADD CONSTRAINT "VideoRender_videoProjectId_fkey" FOREIGN KEY ("videoProjectId") REFERENCES "VideoProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackgroundJob" ADD CONSTRAINT "BackgroundJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
