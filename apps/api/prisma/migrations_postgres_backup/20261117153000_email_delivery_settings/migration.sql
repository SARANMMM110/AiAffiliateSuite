-- CreateTable
CREATE TABLE "EmailDeliverySettings" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "fromName" TEXT,
    "fromEmail" TEXT,
    "replyToEmail" TEXT,
    "physicalAddress" TEXT,
    "smtpHost" TEXT,
    "smtpPort" INTEGER NOT NULL DEFAULT 587,
    "smtpUsername" TEXT,
    "smtpPassword" TEXT,
    "smtpEncryption" TEXT NOT NULL DEFAULT 'STARTTLS',
    "emailsPerMinute" INTEGER NOT NULL DEFAULT 30,
    "imapHost" TEXT,
    "imapPort" INTEGER NOT NULL DEFAULT 993,
    "imapUsername" TEXT,
    "imapPassword" TEXT,
    "imapEncryption" TEXT NOT NULL DEFAULT 'SSL/TLS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailDeliverySettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailDeliverySettings_userId_key" ON "EmailDeliverySettings"("userId");

-- AddForeignKey
ALTER TABLE "EmailDeliverySettings" ADD CONSTRAINT "EmailDeliverySettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
