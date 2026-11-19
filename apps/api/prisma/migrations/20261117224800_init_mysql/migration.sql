-- CreateTable
CREATE TABLE `Plan` (
    `id` VARCHAR(191) NOT NULL,
    `code` ENUM('PERSONAL', 'PRO', 'UNLIMITED', 'AGENCY_50', 'AGENCY_100', 'AGENCY_250', 'WHITELABEL') NOT NULL,
    `tier` ENUM('TIER1', 'TIER2', 'TIER3') NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `seatLimit` INTEGER NULL,
    `monthlyCredits` INTEGER NOT NULL DEFAULT 0,
    `allowsCustomDomain` BOOLEAN NOT NULL DEFAULT false,
    `allowsSubUsers` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `features` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Plan_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NULL,
    `role` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `planCode` ENUM('PERSONAL', 'PRO', 'UNLIMITED', 'AGENCY_50', 'AGENCY_100', 'AGENCY_250', 'WHITELABEL') NULL,
    `planId` VARCHAR(191) NULL,
    `agencyOwnerId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    INDEX `User_role_idx`(`role`),
    INDEX `User_planCode_idx`(`planCode`),
    INDEX `User_agencyOwnerId_idx`(`agencyOwnerId`),
    INDEX `User_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RegistrationInvite` (
    `id` VARCHAR(191) NOT NULL,
    `tokenHash` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `planCode` ENUM('PERSONAL', 'PRO', 'UNLIMITED', 'AGENCY_50', 'AGENCY_100', 'AGENCY_250', 'WHITELABEL') NOT NULL,
    `planId` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `status` ENUM('ACTIVE', 'REVOKED', 'EXHAUSTED', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
    `maxUses` INTEGER NOT NULL DEFAULT 1,
    `useCount` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `acceptedUserId` VARCHAR(191) NULL,
    `acceptedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `RegistrationInvite_tokenHash_key`(`tokenHash`),
    INDEX `RegistrationInvite_planCode_idx`(`planCode`),
    INDEX `RegistrationInvite_status_idx`(`status`),
    INDEX `RegistrationInvite_createdById_idx`(`createdById`),
    INDEX `RegistrationInvite_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AgencyMembership` (
    `id` VARCHAR(191) NOT NULL,
    `agencyOwnerId` VARCHAR(191) NOT NULL,
    `memberUserId` VARCHAR(191) NULL,
    `email` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NULL,
    `status` ENUM('INVITED', 'ACTIVE', 'DISABLED') NOT NULL DEFAULT 'INVITED',
    `assignedPlanCode` ENUM('PERSONAL', 'PRO', 'UNLIMITED', 'AGENCY_50', 'AGENCY_100', 'AGENCY_250', 'WHITELABEL') NOT NULL,
    `assignedPlanId` VARCHAR(191) NOT NULL,
    `inviteTokenHash` VARCHAR(191) NULL,
    `invitedById` VARCHAR(191) NOT NULL,
    `acceptedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AgencyMembership_inviteTokenHash_key`(`inviteTokenHash`),
    INDEX `AgencyMembership_memberUserId_idx`(`memberUserId`),
    INDEX `AgencyMembership_agencyOwnerId_status_idx`(`agencyOwnerId`, `status`),
    INDEX `AgencyMembership_assignedPlanCode_idx`(`assignedPlanCode`),
    UNIQUE INDEX `AgencyMembership_agencyOwnerId_email_key`(`agencyOwnerId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WhitelabelDomain` (
    `id` VARCHAR(191) NOT NULL,
    `ownerUserId` VARCHAR(191) NOT NULL,
    `hostname` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'ACTIVE', 'DISABLED') NOT NULL DEFAULT 'PENDING',
    `brandName` VARCHAR(191) NULL,
    `primaryColor` VARCHAR(191) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `WhitelabelDomain_hostname_key`(`hostname`),
    INDEX `WhitelabelDomain_ownerUserId_idx`(`ownerUserId`),
    INDEX `WhitelabelDomain_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserSession` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `tokenHash` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `userAgent` VARCHAR(191) NULL,
    `ipAddress` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `UserSession_tokenHash_key`(`tokenHash`),
    INDEX `UserSession_userId_idx`(`userId`),
    INDEX `UserSession_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PasswordResetToken` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `tokenHash` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PasswordResetToken_tokenHash_key`(`tokenHash`),
    INDEX `PasswordResetToken_userId_idx`(`userId`),
    INDEX `PasswordResetToken_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CreditAccount` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `balance` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CreditAccount_userId_key`(`userId`),
    INDEX `CreditAccount_balance_idx`(`balance`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CreditTransaction` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `type` ENUM('INITIAL_ALLOCATION', 'PURCHASE', 'AI_GENERATION', 'REFUND', 'ADMIN_ADJUSTMENT') NOT NULL,
    `amount` INTEGER NOT NULL,
    `previousBalance` INTEGER NOT NULL,
    `resultingBalance` INTEGER NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `referenceId` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CreditTransaction_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `CreditTransaction_accountId_createdAt_idx`(`accountId`, `createdAt`),
    INDEX `CreditTransaction_referenceId_idx`(`referenceId`),
    INDEX `CreditTransaction_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AIProvider` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NOT NULL,
    `capabilities` JSON NOT NULL,
    `isEnabled` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AIProvider_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GeneratedAsset` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `kind` ENUM('IMAGE', 'AUDIO', 'VIDEO', 'DOCUMENT', 'OTHER') NOT NULL,
    `status` ENUM('PENDING', 'READY', 'FAILED', 'DELETED') NOT NULL DEFAULT 'PENDING',
    `storageKey` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `byteSize` INTEGER NOT NULL,
    `checksum` VARCHAR(191) NULL,
    `providerKey` VARCHAR(191) NULL,
    `creditTransactionId` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GeneratedAsset_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `GeneratedAsset_status_idx`(`status`),
    INDEX `GeneratedAsset_storageKey_idx`(`storageKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `status` ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Project_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `Project_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LandingPage` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `publicId` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `document` JSON NOT NULL,
    `affiliateLink` VARCHAR(191) NULL,
    `sourceProductUrl` VARCHAR(191) NULL,
    `extractionNotes` VARCHAR(191) NULL,
    `aiEnhanced` BOOLEAN NOT NULL DEFAULT false,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LandingPage_publicId_key`(`publicId`),
    INDEX `LandingPage_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `LandingPage_status_idx`(`status`),
    INDEX `LandingPage_publicId_idx`(`publicId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WriteGeneration` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `kind` ENUM('EMAIL', 'DESCRIPTION', 'POST') NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `input` JSON NOT NULL,
    `content` VARCHAR(191) NOT NULL,
    `providerKey` VARCHAR(191) NOT NULL,
    `creditCost` INTEGER NOT NULL,
    `creditTransactionId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WriteGeneration_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `WriteGeneration_kind_idx`(`kind`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Campaign` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `objective` VARCHAR(191) NULL,
    `campaignType` VARCHAR(191) NULL,
    `targetAudience` VARCHAR(191) NULL,
    `marketNiche` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `startDate` DATETIME(3) NULL,
    `endDate` DATETIME(3) NULL,
    `productName` VARCHAR(191) NULL,
    `productDescription` VARCHAR(191) NULL,
    `vendorName` VARCHAR(191) NULL,
    `affiliateUrl` VARCHAR(191) NULL,
    `trackingUrl` VARCHAR(191) NULL,
    `productPrice` VARCHAR(191) NULL,
    `commissionInfo` VARCHAR(191) NULL,
    `offerDetails` VARCHAR(191) NULL,
    `promotionalNotes` VARCHAR(191) NULL,
    `coreAngle` VARCHAR(191) NULL,
    `mainBenefit` VARCHAR(191) NULL,
    `usp` VARCHAR(191) NULL,
    `primaryMessage` VARCHAR(191) NULL,
    `callToAction` VARCHAR(191) NULL,
    `trafficSources` JSON NULL,
    `promotionalStrategy` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Campaign_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `Campaign_projectId_idx`(`projectId`),
    INDEX `Campaign_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VoiceProfile` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'TRAINING', 'READY', 'FAILED', 'DELETED') NOT NULL DEFAULT 'DRAFT',
    `providerKey` VARCHAR(191) NOT NULL DEFAULT 'stub',
    `providerVoiceId` VARCHAR(191) NULL,
    `consentAcceptedAt` DATETIME(3) NOT NULL,
    `consentStatement` VARCHAR(191) NOT NULL,
    `consentIp` VARCHAR(191) NULL,
    `lastTrainedAt` DATETIME(3) NULL,
    `sampleAssetId` VARCHAR(191) NULL,
    `previewAssetId` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VoiceProfile_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `VoiceProfile_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VoiceTrainingJob` (
    `id` VARCHAR(191) NOT NULL,
    `voiceProfileId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'UPLOADING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `providerKey` VARCHAR(191) NOT NULL,
    `providerJobId` VARCHAR(191) NULL,
    `sampleAssetId` VARCHAR(191) NULL,
    `errorMessage` VARCHAR(191) NULL,
    `creditTransactionId` VARCHAR(191) NULL,
    `backgroundJobId` VARCHAR(191) NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VoiceTrainingJob_voiceProfileId_createdAt_idx`(`voiceProfileId`, `createdAt`),
    INDEX `VoiceTrainingJob_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `VoiceTrainingJob_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VideoProject` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `productUrl` VARCHAR(191) NOT NULL,
    `productName` VARCHAR(191) NULL,
    `productSummary` VARCHAR(191) NULL,
    `extractionNotes` VARCHAR(191) NULL,
    `videoType` ENUM('SALES', 'PRODUCT_PROMOTION', 'EXPLAINER') NOT NULL DEFAULT 'PRODUCT_PROMOTION',
    `scriptStyle` ENUM('EASY', 'PROFESSIONAL', 'CONVERSATIONAL', 'PERSUASIVE') NOT NULL DEFAULT 'CONVERSATIONAL',
    `aspectRatio` ENUM('LANDSCAPE_16_9') NOT NULL DEFAULT 'LANDSCAPE_16_9',
    `status` ENUM('DRAFT', 'ANALYZING', 'SCRIPT_READY', 'SCENES_READY', 'GENERATING_ASSETS', 'READY_TO_RENDER', 'RENDERING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'DRAFT',
    `script` VARCHAR(191) NULL,
    `voiceProfileId` VARCHAR(191) NULL,
    `renderAssetId` VARCHAR(191) NULL,
    `renderDurationSec` DOUBLE NULL,
    `renderWidth` INTEGER NULL,
    `renderHeight` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VideoProject_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `VideoProject_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VideoScene` (
    `id` VARCHAR(191) NOT NULL,
    `videoProjectId` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `narrationText` VARCHAR(191) NOT NULL DEFAULT '',
    `imagePrompt` VARCHAR(191) NOT NULL DEFAULT '',
    `imageAssetId` VARCHAR(191) NULL,
    `audioAssetId` VARCHAR(191) NULL,
    `referenceAssetId` VARCHAR(191) NULL,
    `durationSec` DOUBLE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VideoScene_videoProjectId_idx`(`videoProjectId`),
    UNIQUE INDEX `VideoScene_videoProjectId_order_key`(`videoProjectId`, `order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VideoRender` (
    `id` VARCHAR(191) NOT NULL,
    `videoProjectId` VARCHAR(191) NOT NULL,
    `status` ENUM('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'QUEUED',
    `rendererKey` VARCHAR(191) NOT NULL,
    `outputAssetId` VARCHAR(191) NULL,
    `errorMessage` VARCHAR(191) NULL,
    `creditTransactionId` VARCHAR(191) NULL,
    `backgroundJobId` VARCHAR(191) NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `durationSec` DOUBLE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VideoRender_videoProjectId_createdAt_idx`(`videoProjectId`, `createdAt`),
    INDEX `VideoRender_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BackgroundJob` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `type` ENUM('PRODUCT_ANALYSIS', 'SCRIPT_GENERATION', 'SCENE_IMAGE', 'SCENE_AUDIO', 'BATCH_SCENE_ASSETS', 'VIDEO_RENDER', 'VOICE_TRAINING', 'VOICE_PREVIEW', 'EMAIL_CAMPAIGN_DISPATCH', 'EMAIL_SEND', 'EMAIL_AUTOMATION_STEP') NOT NULL,
    `status` ENUM('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'QUEUED',
    `progress` INTEGER NOT NULL DEFAULT 0,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 3,
    `idempotencyKey` VARCHAR(191) NULL,
    `resourceType` VARCHAR(191) NULL,
    `resourceId` VARCHAR(191) NULL,
    `payload` JSON NULL,
    `result` JSON NULL,
    `errorMessage` VARCHAR(191) NULL,
    `lockedAt` DATETIME(3) NULL,
    `lockedBy` VARCHAR(191) NULL,
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `BackgroundJob_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `BackgroundJob_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `BackgroundJob_resourceType_resourceId_idx`(`resourceType`, `resourceId`),
    UNIQUE INDEX `BackgroundJob_idempotencyKey_key`(`idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Subscriber` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `emailNormalized` VARCHAR(191) NOT NULL,
    `firstName` VARCHAR(191) NULL,
    `lastName` VARCHAR(191) NULL,
    `status` ENUM('ACTIVE', 'UNSUBSCRIBED', 'BOUNCED', 'COMPLAINED', 'SUPPRESSED') NOT NULL DEFAULT 'ACTIVE',
    `source` VARCHAR(191) NULL,
    `customFields` JSON NULL,
    `marketingConsent` BOOLEAN NOT NULL DEFAULT false,
    `consentAt` DATETIME(3) NULL,
    `consentSource` VARCHAR(191) NULL,
    `consentMethod` VARCHAR(191) NULL,
    `unsubscribedAt` DATETIME(3) NULL,
    `unsubscribeSource` VARCHAR(191) NULL,
    `suppressedAt` DATETIME(3) NULL,
    `suppressReason` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Subscriber_userId_status_idx`(`userId`, `status`),
    INDEX `Subscriber_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `Subscriber_userId_marketingConsent_idx`(`userId`, `marketingConsent`),
    UNIQUE INDEX `Subscriber_userId_emailNormalized_key`(`userId`, `emailNormalized`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailList` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailList_userId_updatedAt_idx`(`userId`, `updatedAt`),
    UNIQUE INDEX `EmailList_userId_name_key`(`userId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailListMember` (
    `id` VARCHAR(191) NOT NULL,
    `listId` VARCHAR(191) NOT NULL,
    `subscriberId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EmailListMember_subscriberId_idx`(`subscriberId`),
    UNIQUE INDEX `EmailListMember_listId_subscriberId_key`(`listId`, `subscriberId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailTag` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailTag_userId_updatedAt_idx`(`userId`, `updatedAt`),
    UNIQUE INDEX `EmailTag_userId_name_key`(`userId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SubscriberTag` (
    `id` VARCHAR(191) NOT NULL,
    `subscriberId` VARCHAR(191) NOT NULL,
    `tagId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SubscriberTag_tagId_idx`(`tagId`),
    UNIQUE INDEX `SubscriberTag_subscriberId_tagId_key`(`subscriberId`, `tagId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailSegment` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `definition` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailSegment_userId_updatedAt_idx`(`userId`, `updatedAt`),
    UNIQUE INDEX `EmailSegment_userId_name_key`(`userId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ConsentEvent` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `subscriberId` VARCHAR(191) NOT NULL,
    `type` ENUM('MARKETING', 'TRANSACTIONAL') NOT NULL,
    `action` ENUM('GRANTED', 'WITHDRAWN', 'UPDATED') NOT NULL,
    `source` VARCHAR(191) NULL,
    `method` VARCHAR(191) NULL,
    `evidence` VARCHAR(191) NULL,
    `ipAddress` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ConsentEvent_subscriberId_createdAt_idx`(`subscriberId`, `createdAt`),
    INDEX `ConsentEvent_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SubscriptionForm` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `publicKey` VARCHAR(191) NOT NULL,
    `listId` VARCHAR(191) NULL,
    `requireConsent` BOOLEAN NOT NULL DEFAULT true,
    `doubleOptIn` BOOLEAN NOT NULL DEFAULT false,
    `successMessage` VARCHAR(191) NOT NULL DEFAULT 'Thanks � you are subscribed.',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `design` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SubscriptionForm_publicKey_key`(`publicKey`),
    INDEX `SubscriptionForm_userId_updatedAt_idx`(`userId`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NULL,
    `subject` VARCHAR(191) NOT NULL,
    `previewText` VARCHAR(191) NULL,
    `htmlContent` VARCHAR(191) NOT NULL,
    `textContent` VARCHAR(191) NOT NULL,
    `isStarter` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailTemplate_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `EmailTemplate_userId_category_idx`(`userId`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailDraft` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `previewText` VARCHAR(191) NULL,
    `fromName` VARCHAR(191) NULL,
    `fromEmail` VARCHAR(191) NULL,
    `replyTo` VARCHAR(191) NULL,
    `htmlContent` VARCHAR(191) NOT NULL,
    `textContent` VARCHAR(191) NOT NULL,
    `templateId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailDraft_userId_updatedAt_idx`(`userId`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailCampaign` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'QUEUED', 'SENDING', 'PAUSED', 'COMPLETED', 'CANCELLED', 'FAILED') NOT NULL DEFAULT 'DRAFT',
    `subject` VARCHAR(191) NOT NULL,
    `previewText` VARCHAR(191) NULL,
    `fromName` VARCHAR(191) NULL,
    `fromEmail` VARCHAR(191) NULL,
    `replyTo` VARCHAR(191) NULL,
    `htmlContent` VARCHAR(191) NOT NULL,
    `textContent` VARCHAR(191) NOT NULL,
    `audience` JSON NOT NULL,
    `scheduledAt` DATETIME(3) NULL,
    `timezone` VARCHAR(191) NULL DEFAULT 'UTC',
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `errorMessage` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailCampaign_userId_status_idx`(`userId`, `status`),
    INDEX `EmailCampaign_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `EmailCampaign_status_scheduledAt_idx`(`status`, `scheduledAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailCampaignRecipient` (
    `id` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NOT NULL,
    `subscriberId` VARCHAR(191) NOT NULL,
    `excludedReason` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EmailCampaignRecipient_subscriberId_idx`(`subscriberId`),
    UNIQUE INDEX `EmailCampaignRecipient_campaignId_subscriberId_key`(`campaignId`, `subscriberId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailDelivery` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `subscriberId` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NULL,
    `automationId` VARCHAR(191) NULL,
    `enrollmentId` VARCHAR(191) NULL,
    `channel` VARCHAR(191) NOT NULL DEFAULT 'marketing',
    `status` ENUM('QUEUED', 'SENDING', 'ACCEPTED', 'DELIVERED', 'DEFERRED', 'BOUNCED', 'COMPLAINED', 'REJECTED', 'CANCELLED', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `subject` VARCHAR(191) NOT NULL,
    `htmlContent` VARCHAR(191) NOT NULL,
    `textContent` VARCHAR(191) NOT NULL,
    `providerKey` VARCHAR(191) NOT NULL DEFAULT 'mock',
    `providerMessageId` VARCHAR(191) NULL,
    `idempotencyKey` VARCHAR(191) NOT NULL,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `lastError` VARCHAR(191) NULL,
    `unsubscribeToken` VARCHAR(191) NOT NULL,
    `queuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sentAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EmailDelivery_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `EmailDelivery_unsubscribeToken_key`(`unsubscribeToken`),
    INDEX `EmailDelivery_userId_status_idx`(`userId`, `status`),
    INDEX `EmailDelivery_campaignId_idx`(`campaignId`),
    INDEX `EmailDelivery_subscriberId_createdAt_idx`(`subscriberId`, `createdAt`),
    INDEX `EmailDelivery_providerMessageId_idx`(`providerMessageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailEvent` (
    `id` VARCHAR(191) NOT NULL,
    `deliveryId` VARCHAR(191) NOT NULL,
    `type` ENUM('ACCEPTED', 'DELIVERED', 'DEFERRED', 'BOUNCED', 'COMPLAINED', 'REJECTED', 'OPENED', 'CLICKED', 'UNSUBSCRIBED') NOT NULL,
    `occurredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `meta` JSON NULL,
    `providerEventId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EmailEvent_deliveryId_type_idx`(`deliveryId`, `type`),
    INDEX `EmailEvent_type_occurredAt_idx`(`type`, `occurredAt`),
    UNIQUE INDEX `EmailEvent_providerEventId_key`(`providerEventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailAutomation` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `triggerType` VARCHAR(191) NOT NULL,
    `triggerConfig` JSON NULL,
    `isStarter` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EmailAutomation_userId_status_idx`(`userId`, `status`),
    INDEX `EmailAutomation_userId_updatedAt_idx`(`userId`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationStep` (
    `id` VARCHAR(191) NOT NULL,
    `automationId` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL,
    `type` ENUM('SEND_EMAIL', 'WAIT', 'ADD_TAG', 'REMOVE_TAG', 'ADD_TO_LIST', 'REMOVE_FROM_LIST', 'CONDITION') NOT NULL,
    `config` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AutomationStep_automationId_idx`(`automationId`),
    UNIQUE INDEX `AutomationStep_automationId_order_key`(`automationId`, `order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationEnrollment` (
    `id` VARCHAR(191) NOT NULL,
    `automationId` VARCHAR(191) NOT NULL,
    `subscriberId` VARCHAR(191) NOT NULL,
    `status` ENUM('ACTIVE', 'WAITING', 'COMPLETED', 'CANCELLED', 'FAILED') NOT NULL DEFAULT 'ACTIVE',
    `currentStep` INTEGER NOT NULL DEFAULT 0,
    `nextRunAt` DATETIME(3) NULL,
    `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AutomationEnrollment_status_nextRunAt_idx`(`status`, `nextRunAt`),
    INDEX `AutomationEnrollment_subscriberId_idx`(`subscriberId`),
    UNIQUE INDEX `AutomationEnrollment_automationId_subscriberId_key`(`automationId`, `subscriberId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationExecution` (
    `id` VARCHAR(191) NOT NULL,
    `enrollmentId` VARCHAR(191) NOT NULL,
    `stepOrder` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `result` JSON NULL,
    `errorMessage` VARCHAR(191) NULL,
    `executedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AutomationExecution_enrollmentId_executedAt_idx`(`enrollmentId`, `executedAt`),
    UNIQUE INDEX `AutomationExecution_enrollmentId_stepOrder_key`(`enrollmentId`, `stepOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Bonus` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `shortDescription` VARCHAR(191) NULL,
    `detailedDescription` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `coverImageUrl` VARCHAR(191) NULL,
    `coverAssetId` VARCHAR(191) NULL,
    `bonusValue` DECIMAL(12, 2) NULL,
    `originalValue` DECIMAL(12, 2) NULL,
    `bonusType` ENUM('EBOOK', 'CHECKLIST', 'TEMPLATE', 'GUIDE', 'VIDEO', 'AUDIO', 'COURSE', 'RESOURCE_COLLECTION', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `deliveryType` ENUM('DOWNLOAD', 'INTERNAL_PAGE', 'EXTERNAL_URL', 'COLLECTION') NOT NULL DEFAULT 'DOWNLOAD',
    `benefits` JSON NULL,
    `targetAudience` VARCHAR(191) NULL,
    `instructions` VARCHAR(191) NULL,
    `callToAction` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `slug` VARCHAR(191) NULL,
    `externalUrl` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Bonus_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `Bonus_status_idx`(`status`),
    INDEX `Bonus_bonusType_idx`(`bonusType`),
    UNIQUE INDEX `Bonus_userId_slug_key`(`userId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BonusResource` (
    `id` VARCHAR(191) NOT NULL,
    `bonusId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `resourceType` VARCHAR(191) NULL,
    `fileUrl` VARCHAR(191) NULL,
    `fileAssetId` VARCHAR(191) NULL,
    `externalUrl` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `BonusResource_bonusId_sortOrder_idx`(`bonusId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BonusBundle` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `displayedValue` DECIMAL(12, 2) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `BonusBundle_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `BonusBundle_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BonusBundleItem` (
    `id` VARCHAR(191) NOT NULL,
    `bundleId` VARCHAR(191) NOT NULL,
    `bonusId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `BonusBundleItem_bundleId_sortOrder_idx`(`bundleId`, `sortOrder`),
    UNIQUE INDEX `BonusBundleItem_bundleId_bonusId_key`(`bundleId`, `bonusId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Thumbnail` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'COMPLETED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `width` INTEGER NOT NULL DEFAULT 1280,
    `height` INTEGER NOT NULL DEFAULT 720,
    `preset` VARCHAR(191) NULL,
    `templateKey` VARCHAR(191) NULL,
    `designJson` JSON NOT NULL,
    `previewUrl` VARCHAR(191) NULL,
    `exportUrl` VARCHAR(191) NULL,
    `exportFormat` VARCHAR(191) NULL,
    `assetId` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Thumbnail_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `Thumbnail_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ThumbnailTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `designJson` JSON NOT NULL,
    `previewUrl` VARCHAR(191) NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ThumbnailTemplate_key_key`(`key`),
    INDEX `ThumbnailTemplate_category_idx`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignAsset` (
    `id` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NOT NULL,
    `kind` ENUM('LANDING_PAGE', 'EMAIL_TEMPLATE', 'EMAIL_CAMPAIGN', 'VIDEO_PROJECT', 'THUMBNAIL', 'BONUS', 'BONUS_BUNDLE', 'WRITE', 'MEDIA') NOT NULL,
    `resourceId` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CampaignAsset_campaignId_sortOrder_idx`(`campaignId`, `sortOrder`),
    INDEX `CampaignAsset_kind_resourceId_idx`(`kind`, `resourceId`),
    UNIQUE INDEX `CampaignAsset_campaignId_kind_resourceId_key`(`campaignId`, `kind`, `resourceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignEvent` (
    `id` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `eventType` ENUM('VISIT', 'LANDING_VIEW', 'CLICK', 'LEAD', 'CONVERSION', 'EMAIL_OPEN', 'EMAIL_CLICK', 'OTHER') NOT NULL,
    `source` VARCHAR(191) NULL,
    `value` DECIMAL(12, 2) NULL,
    `metadata` JSON NULL,
    `occurredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CampaignEvent_campaignId_occurredAt_idx`(`campaignId`, `occurredAt`),
    INDEX `CampaignEvent_userId_occurredAt_idx`(`userId`, `occurredAt`),
    INDEX `CampaignEvent_eventType_idx`(`eventType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignActivity` (
    `id` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `summary` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CampaignActivity_campaignId_createdAt_idx`(`campaignId`, `createdAt`),
    INDEX `CampaignActivity_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailDeliverySettings` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `fromName` VARCHAR(191) NULL,
    `fromEmail` VARCHAR(191) NULL,
    `replyToEmail` VARCHAR(191) NULL,
    `physicalAddress` VARCHAR(191) NULL,
    `smtpHost` VARCHAR(191) NULL,
    `smtpPort` INTEGER NOT NULL DEFAULT 587,
    `smtpUsername` VARCHAR(191) NULL,
    `smtpPassword` VARCHAR(191) NULL,
    `smtpEncryption` VARCHAR(191) NOT NULL DEFAULT 'STARTTLS',
    `emailsPerMinute` INTEGER NOT NULL DEFAULT 30,
    `imapHost` VARCHAR(191) NULL,
    `imapPort` INTEGER NOT NULL DEFAULT 993,
    `imapUsername` VARCHAR(191) NULL,
    `imapPassword` VARCHAR(191) NULL,
    `imapEncryption` VARCHAR(191) NOT NULL DEFAULT 'SSL/TLS',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EmailDeliverySettings_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_ThumbnailCampaigns` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_ThumbnailCampaigns_AB_unique`(`A`, `B`),
    INDEX `_ThumbnailCampaigns_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_BonusCampaigns` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_BonusCampaigns_AB_unique`(`A`, `B`),
    INDEX `_BonusCampaigns_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_BundleCampaigns` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_BundleCampaigns_AB_unique`(`A`, `B`),
    INDEX `_BundleCampaigns_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `Plan`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_agencyOwnerId_fkey` FOREIGN KEY (`agencyOwnerId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RegistrationInvite` ADD CONSTRAINT `RegistrationInvite_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `Plan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RegistrationInvite` ADD CONSTRAINT `RegistrationInvite_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RegistrationInvite` ADD CONSTRAINT `RegistrationInvite_acceptedUserId_fkey` FOREIGN KEY (`acceptedUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgencyMembership` ADD CONSTRAINT `AgencyMembership_agencyOwnerId_fkey` FOREIGN KEY (`agencyOwnerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgencyMembership` ADD CONSTRAINT `AgencyMembership_memberUserId_fkey` FOREIGN KEY (`memberUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgencyMembership` ADD CONSTRAINT `AgencyMembership_assignedPlanId_fkey` FOREIGN KEY (`assignedPlanId`) REFERENCES `Plan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WhitelabelDomain` ADD CONSTRAINT `WhitelabelDomain_ownerUserId_fkey` FOREIGN KEY (`ownerUserId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserSession` ADD CONSTRAINT `UserSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PasswordResetToken` ADD CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CreditAccount` ADD CONSTRAINT `CreditAccount_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CreditTransaction` ADD CONSTRAINT `CreditTransaction_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CreditTransaction` ADD CONSTRAINT `CreditTransaction_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `CreditAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GeneratedAsset` ADD CONSTRAINT `GeneratedAsset_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LandingPage` ADD CONSTRAINT `LandingPage_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LandingPage` ADD CONSTRAINT `LandingPage_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WriteGeneration` ADD CONSTRAINT `WriteGeneration_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Campaign` ADD CONSTRAINT `Campaign_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Campaign` ADD CONSTRAINT `Campaign_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VoiceProfile` ADD CONSTRAINT `VoiceProfile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VoiceTrainingJob` ADD CONSTRAINT `VoiceTrainingJob_voiceProfileId_fkey` FOREIGN KEY (`voiceProfileId`) REFERENCES `VoiceProfile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VideoProject` ADD CONSTRAINT `VideoProject_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VideoProject` ADD CONSTRAINT `VideoProject_voiceProfileId_fkey` FOREIGN KEY (`voiceProfileId`) REFERENCES `VoiceProfile`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VideoScene` ADD CONSTRAINT `VideoScene_videoProjectId_fkey` FOREIGN KEY (`videoProjectId`) REFERENCES `VideoProject`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VideoRender` ADD CONSTRAINT `VideoRender_videoProjectId_fkey` FOREIGN KEY (`videoProjectId`) REFERENCES `VideoProject`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BackgroundJob` ADD CONSTRAINT `BackgroundJob_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subscriber` ADD CONSTRAINT `Subscriber_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailList` ADD CONSTRAINT `EmailList_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailListMember` ADD CONSTRAINT `EmailListMember_listId_fkey` FOREIGN KEY (`listId`) REFERENCES `EmailList`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailListMember` ADD CONSTRAINT `EmailListMember_subscriberId_fkey` FOREIGN KEY (`subscriberId`) REFERENCES `Subscriber`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailTag` ADD CONSTRAINT `EmailTag_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SubscriberTag` ADD CONSTRAINT `SubscriberTag_subscriberId_fkey` FOREIGN KEY (`subscriberId`) REFERENCES `Subscriber`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SubscriberTag` ADD CONSTRAINT `SubscriberTag_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `EmailTag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailSegment` ADD CONSTRAINT `EmailSegment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ConsentEvent` ADD CONSTRAINT `ConsentEvent_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ConsentEvent` ADD CONSTRAINT `ConsentEvent_subscriberId_fkey` FOREIGN KEY (`subscriberId`) REFERENCES `Subscriber`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SubscriptionForm` ADD CONSTRAINT `SubscriptionForm_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SubscriptionForm` ADD CONSTRAINT `SubscriptionForm_listId_fkey` FOREIGN KEY (`listId`) REFERENCES `EmailList`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailTemplate` ADD CONSTRAINT `EmailTemplate_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailDraft` ADD CONSTRAINT `EmailDraft_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailCampaign` ADD CONSTRAINT `EmailCampaign_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailCampaignRecipient` ADD CONSTRAINT `EmailCampaignRecipient_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `EmailCampaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailCampaignRecipient` ADD CONSTRAINT `EmailCampaignRecipient_subscriberId_fkey` FOREIGN KEY (`subscriberId`) REFERENCES `Subscriber`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailDelivery` ADD CONSTRAINT `EmailDelivery_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailDelivery` ADD CONSTRAINT `EmailDelivery_subscriberId_fkey` FOREIGN KEY (`subscriberId`) REFERENCES `Subscriber`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailDelivery` ADD CONSTRAINT `EmailDelivery_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `EmailCampaign`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailEvent` ADD CONSTRAINT `EmailEvent_deliveryId_fkey` FOREIGN KEY (`deliveryId`) REFERENCES `EmailDelivery`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailAutomation` ADD CONSTRAINT `EmailAutomation_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AutomationStep` ADD CONSTRAINT `AutomationStep_automationId_fkey` FOREIGN KEY (`automationId`) REFERENCES `EmailAutomation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AutomationEnrollment` ADD CONSTRAINT `AutomationEnrollment_automationId_fkey` FOREIGN KEY (`automationId`) REFERENCES `EmailAutomation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AutomationEnrollment` ADD CONSTRAINT `AutomationEnrollment_subscriberId_fkey` FOREIGN KEY (`subscriberId`) REFERENCES `Subscriber`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AutomationExecution` ADD CONSTRAINT `AutomationExecution_enrollmentId_fkey` FOREIGN KEY (`enrollmentId`) REFERENCES `AutomationEnrollment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Bonus` ADD CONSTRAINT `Bonus_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BonusResource` ADD CONSTRAINT `BonusResource_bonusId_fkey` FOREIGN KEY (`bonusId`) REFERENCES `Bonus`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BonusBundle` ADD CONSTRAINT `BonusBundle_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BonusBundleItem` ADD CONSTRAINT `BonusBundleItem_bundleId_fkey` FOREIGN KEY (`bundleId`) REFERENCES `BonusBundle`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BonusBundleItem` ADD CONSTRAINT `BonusBundleItem_bonusId_fkey` FOREIGN KEY (`bonusId`) REFERENCES `Bonus`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Thumbnail` ADD CONSTRAINT `Thumbnail_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignAsset` ADD CONSTRAINT `CampaignAsset_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignEvent` ADD CONSTRAINT `CampaignEvent_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignEvent` ADD CONSTRAINT `CampaignEvent_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignActivity` ADD CONSTRAINT `CampaignActivity_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignActivity` ADD CONSTRAINT `CampaignActivity_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailDeliverySettings` ADD CONSTRAINT `EmailDeliverySettings_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_ThumbnailCampaigns` ADD CONSTRAINT `_ThumbnailCampaigns_A_fkey` FOREIGN KEY (`A`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_ThumbnailCampaigns` ADD CONSTRAINT `_ThumbnailCampaigns_B_fkey` FOREIGN KEY (`B`) REFERENCES `Thumbnail`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_BonusCampaigns` ADD CONSTRAINT `_BonusCampaigns_A_fkey` FOREIGN KEY (`A`) REFERENCES `Bonus`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_BonusCampaigns` ADD CONSTRAINT `_BonusCampaigns_B_fkey` FOREIGN KEY (`B`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_BundleCampaigns` ADD CONSTRAINT `_BundleCampaigns_A_fkey` FOREIGN KEY (`A`) REFERENCES `BonusBundle`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_BundleCampaigns` ADD CONSTRAINT `_BundleCampaigns_B_fkey` FOREIGN KEY (`B`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

