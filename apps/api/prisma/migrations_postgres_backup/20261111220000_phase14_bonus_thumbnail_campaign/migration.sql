-- Phase 14: Bonus Studio, Thumbnail Studio, Campaign Studio

CREATE TYPE "BonusStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "BonusType" AS ENUM ('EBOOK', 'CHECKLIST', 'TEMPLATE', 'GUIDE', 'VIDEO', 'AUDIO', 'COURSE', 'RESOURCE_COLLECTION', 'OTHER');
CREATE TYPE "BonusDeliveryType" AS ENUM ('DOWNLOAD', 'INTERNAL_PAGE', 'EXTERNAL_URL', 'COLLECTION');
CREATE TYPE "ThumbnailStatus" AS ENUM ('DRAFT', 'COMPLETED', 'ARCHIVED');
CREATE TYPE "CampaignAssetKind" AS ENUM ('LANDING_PAGE', 'EMAIL_TEMPLATE', 'EMAIL_CAMPAIGN', 'VIDEO_PROJECT', 'THUMBNAIL', 'BONUS', 'BONUS_BUNDLE', 'WRITE', 'MEDIA');
CREATE TYPE "CampaignEventType" AS ENUM ('VISIT', 'LANDING_VIEW', 'CLICK', 'LEAD', 'CONVERSION', 'EMAIL_OPEN', 'EMAIL_CLICK', 'OTHER');

ALTER TABLE "Campaign"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "objective" TEXT,
  ADD COLUMN IF NOT EXISTS "campaignType" TEXT,
  ADD COLUMN IF NOT EXISTS "targetAudience" TEXT,
  ADD COLUMN IF NOT EXISTS "marketNiche" TEXT,
  ADD COLUMN IF NOT EXISTS "startDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "endDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "productName" TEXT,
  ADD COLUMN IF NOT EXISTS "productDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "vendorName" TEXT,
  ADD COLUMN IF NOT EXISTS "affiliateUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "trackingUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "productPrice" TEXT,
  ADD COLUMN IF NOT EXISTS "commissionInfo" TEXT,
  ADD COLUMN IF NOT EXISTS "offerDetails" TEXT,
  ADD COLUMN IF NOT EXISTS "promotionalNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "coreAngle" TEXT,
  ADD COLUMN IF NOT EXISTS "mainBenefit" TEXT,
  ADD COLUMN IF NOT EXISTS "usp" TEXT,
  ADD COLUMN IF NOT EXISTS "primaryMessage" TEXT,
  ADD COLUMN IF NOT EXISTS "callToAction" TEXT,
  ADD COLUMN IF NOT EXISTS "trafficSources" JSONB,
  ADD COLUMN IF NOT EXISTS "promotionalStrategy" TEXT,
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "metadata" JSONB;

CREATE TABLE "Bonus" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "shortDescription" TEXT,
    "detailedDescription" TEXT,
    "category" TEXT,
    "coverImageUrl" TEXT,
    "coverAssetId" UUID,
    "bonusValue" DECIMAL(12,2),
    "originalValue" DECIMAL(12,2),
    "bonusType" "BonusType" NOT NULL DEFAULT 'OTHER',
    "deliveryType" "BonusDeliveryType" NOT NULL DEFAULT 'DOWNLOAD',
    "benefits" JSONB,
    "targetAudience" TEXT,
    "instructions" TEXT,
    "callToAction" TEXT,
    "status" "BonusStatus" NOT NULL DEFAULT 'DRAFT',
    "slug" TEXT,
    "externalUrl" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bonus_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BonusResource" (
    "id" UUID NOT NULL,
    "bonusId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "resourceType" TEXT,
    "fileUrl" TEXT,
    "fileAssetId" UUID,
    "externalUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BonusResource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BonusBundle" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "displayedValue" DECIMAL(12,2),
    "status" "BonusStatus" NOT NULL DEFAULT 'DRAFT',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BonusBundle_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BonusBundleItem" (
    "id" UUID NOT NULL,
    "bundleId" UUID NOT NULL,
    "bonusId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BonusBundleItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Thumbnail" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "ThumbnailStatus" NOT NULL DEFAULT 'DRAFT',
    "width" INTEGER NOT NULL DEFAULT 1280,
    "height" INTEGER NOT NULL DEFAULT 720,
    "preset" TEXT,
    "templateKey" TEXT,
    "designJson" JSONB NOT NULL,
    "previewUrl" TEXT,
    "exportUrl" TEXT,
    "exportFormat" TEXT,
    "assetId" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Thumbnail_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ThumbnailTemplate" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "designJson" JSONB NOT NULL,
    "previewUrl" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ThumbnailTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CampaignAsset" (
    "id" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "kind" "CampaignAssetKind" NOT NULL,
    "resourceId" UUID NOT NULL,
    "label" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignAsset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CampaignEvent" (
    "id" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventType" "CampaignEventType" NOT NULL,
    "source" TEXT,
    "value" DECIMAL(12,2),
    "metadata" JSONB,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CampaignActivity" (
    "id" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignActivity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "_BonusCampaigns" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL
);

CREATE TABLE "_ThumbnailCampaigns" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL
);

CREATE TABLE "_BundleCampaigns" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL
);

CREATE UNIQUE INDEX "Bonus_userId_slug_key" ON "Bonus"("userId", "slug");
CREATE INDEX "Bonus_userId_updatedAt_idx" ON "Bonus"("userId", "updatedAt");
CREATE INDEX "Bonus_status_idx" ON "Bonus"("status");
CREATE INDEX "Bonus_bonusType_idx" ON "Bonus"("bonusType");

CREATE INDEX "BonusResource_bonusId_sortOrder_idx" ON "BonusResource"("bonusId", "sortOrder");

CREATE INDEX "BonusBundle_userId_updatedAt_idx" ON "BonusBundle"("userId", "updatedAt");
CREATE INDEX "BonusBundle_status_idx" ON "BonusBundle"("status");

CREATE UNIQUE INDEX "BonusBundleItem_bundleId_bonusId_key" ON "BonusBundleItem"("bundleId", "bonusId");
CREATE INDEX "BonusBundleItem_bundleId_sortOrder_idx" ON "BonusBundleItem"("bundleId", "sortOrder");

CREATE INDEX "Thumbnail_userId_updatedAt_idx" ON "Thumbnail"("userId", "updatedAt");
CREATE INDEX "Thumbnail_status_idx" ON "Thumbnail"("status");

CREATE UNIQUE INDEX "ThumbnailTemplate_key_key" ON "ThumbnailTemplate"("key");
CREATE INDEX "ThumbnailTemplate_category_idx" ON "ThumbnailTemplate"("category");

CREATE UNIQUE INDEX "CampaignAsset_campaignId_kind_resourceId_key" ON "CampaignAsset"("campaignId", "kind", "resourceId");
CREATE INDEX "CampaignAsset_campaignId_sortOrder_idx" ON "CampaignAsset"("campaignId", "sortOrder");
CREATE INDEX "CampaignAsset_kind_resourceId_idx" ON "CampaignAsset"("kind", "resourceId");

CREATE INDEX "CampaignEvent_campaignId_occurredAt_idx" ON "CampaignEvent"("campaignId", "occurredAt");
CREATE INDEX "CampaignEvent_userId_occurredAt_idx" ON "CampaignEvent"("userId", "occurredAt");
CREATE INDEX "CampaignEvent_eventType_idx" ON "CampaignEvent"("eventType");

CREATE INDEX "CampaignActivity_campaignId_createdAt_idx" ON "CampaignActivity"("campaignId", "createdAt");
CREATE INDEX "CampaignActivity_userId_createdAt_idx" ON "CampaignActivity"("userId", "createdAt");

CREATE UNIQUE INDEX "_BonusCampaigns_AB_unique" ON "_BonusCampaigns"("A", "B");
CREATE INDEX "_BonusCampaigns_B_index" ON "_BonusCampaigns"("B");
CREATE UNIQUE INDEX "_ThumbnailCampaigns_AB_unique" ON "_ThumbnailCampaigns"("A", "B");
CREATE INDEX "_ThumbnailCampaigns_B_index" ON "_ThumbnailCampaigns"("B");
CREATE UNIQUE INDEX "_BundleCampaigns_AB_unique" ON "_BundleCampaigns"("A", "B");
CREATE INDEX "_BundleCampaigns_B_index" ON "_BundleCampaigns"("B");

ALTER TABLE "Bonus" ADD CONSTRAINT "Bonus_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BonusResource" ADD CONSTRAINT "BonusResource_bonusId_fkey" FOREIGN KEY ("bonusId") REFERENCES "Bonus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BonusBundle" ADD CONSTRAINT "BonusBundle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BonusBundleItem" ADD CONSTRAINT "BonusBundleItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "BonusBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BonusBundleItem" ADD CONSTRAINT "BonusBundleItem_bonusId_fkey" FOREIGN KEY ("bonusId") REFERENCES "Bonus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Thumbnail" ADD CONSTRAINT "Thumbnail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEvent" ADD CONSTRAINT "CampaignEvent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEvent" ADD CONSTRAINT "CampaignEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignActivity" ADD CONSTRAINT "CampaignActivity_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignActivity" ADD CONSTRAINT "CampaignActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "_BonusCampaigns" ADD CONSTRAINT "_BonusCampaigns_A_fkey" FOREIGN KEY ("A") REFERENCES "Bonus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_BonusCampaigns" ADD CONSTRAINT "_BonusCampaigns_B_fkey" FOREIGN KEY ("B") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ThumbnailCampaigns" ADD CONSTRAINT "_ThumbnailCampaigns_A_fkey" FOREIGN KEY ("A") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ThumbnailCampaigns" ADD CONSTRAINT "_ThumbnailCampaigns_B_fkey" FOREIGN KEY ("B") REFERENCES "Thumbnail"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_BundleCampaigns" ADD CONSTRAINT "_BundleCampaigns_A_fkey" FOREIGN KEY ("A") REFERENCES "BonusBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_BundleCampaigns" ADD CONSTRAINT "_BundleCampaigns_B_fkey" FOREIGN KEY ("B") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
