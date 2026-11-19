-- AlterTable
ALTER TABLE "SubscriptionForm" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SubscriptionForm" ADD COLUMN "design" JSONB;
