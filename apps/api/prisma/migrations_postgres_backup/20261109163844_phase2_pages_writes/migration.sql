-- CreateEnum
CREATE TYPE "PageStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "WriteKind" AS ENUM ('EMAIL', 'DESCRIPTION', 'POST');

-- CreateTable
CREATE TABLE "LandingPage" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "projectId" UUID,
    "title" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "document" JSONB NOT NULL,
    "affiliateLink" TEXT,
    "sourceProductUrl" TEXT,
    "extractionNotes" TEXT,
    "aiEnhanced" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LandingPage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WriteGeneration" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "WriteKind" NOT NULL,
    "title" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "content" TEXT NOT NULL,
    "providerKey" TEXT NOT NULL,
    "creditCost" INTEGER NOT NULL,
    "creditTransactionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WriteGeneration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LandingPage_publicId_key" ON "LandingPage"("publicId");

-- CreateIndex
CREATE INDEX "LandingPage_userId_updatedAt_idx" ON "LandingPage"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "LandingPage_status_idx" ON "LandingPage"("status");

-- CreateIndex
CREATE INDEX "LandingPage_publicId_idx" ON "LandingPage"("publicId");

-- CreateIndex
CREATE INDEX "WriteGeneration_userId_createdAt_idx" ON "WriteGeneration"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "WriteGeneration_kind_idx" ON "WriteGeneration"("kind");

-- AddForeignKey
ALTER TABLE "LandingPage" ADD CONSTRAINT "LandingPage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingPage" ADD CONSTRAINT "LandingPage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WriteGeneration" ADD CONSTRAINT "WriteGeneration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
