# Database Schema — Phase 1

PostgreSQL via Prisma. All primary keys are UUID (`uuid()`).

## Enums

| Enum | Values |
|------|--------|
| `Role` | `USER`, `ADMIN` |
| `CreditTransactionType` | `INITIAL_ALLOCATION`, `PURCHASE`, `AI_GENERATION`, `REFUND`, `ADMIN_ADJUSTMENT` |
| `AICapability` | `TEXT`, `IMAGE`, `SPEECH`, `VOICE_TRAINING`, `VIDEO` |
| `AssetKind` | `IMAGE`, `AUDIO`, `VIDEO`, `DOCUMENT`, `OTHER` |
| `AssetStatus` | `PENDING`, `READY`, `FAILED`, `DELETED` |
| `ProjectStatus` | `ACTIVE`, `ARCHIVED` |
| `CampaignStatus` | `DRAFT`, `ACTIVE`, `PAUSED`, `COMPLETED`, `ARCHIVED` |

## Models

### User
- `id`, `email` (unique), `passwordHash`, `fullName?`, `role`, `isActive`
- Relations: sessions, password resets, creditAccount, projects, campaigns, assets

### UserSession
- Opaque `tokenHash` (SHA-256 of session secret), `expiresAt`, `revokedAt?`, `userAgent?`, `ipAddress?`
- Indexed on `tokenHash`, `userId`, `expiresAt`

### PasswordResetToken
- `tokenHash`, `expiresAt`, `usedAt?`
- One-time use; never store plaintext tokens

### CreditAccount
- `userId` unique, `balance` (Int, non-negative)
- Updated only with ledger transactions

### CreditTransaction
- Ledger row: `type`, `amount` (signed int; deductions negative), `previousBalance`, `resultingBalance`
- `description`, `referenceId?`, `metadata` (Json?)
- Indexed on `userId`, `createdAt`, `referenceId`

### AIProvider
- Catalog of configured providers (`key`, `displayName`, `capabilities[]`, `isEnabled`)
- No API secrets in this table (secrets stay in env)

### GeneratedAsset
- Metadata for stored files: `kind`, `status`, `storageKey`, `mimeType`, `byteSize`, `checksum?`
- Optional `providerKey`, `creditTransactionId`, ownership via `userId`

### Project
- User-owned container for future pages/assets: `name`, `description?`, `status`

### Campaign
- Foundation entity linked to optional `projectId`: `name`, `status`

## Integrity rules

1. Deleting a user cascades sessions/tokens; credit history retained or restricted by FK policy (Phase 1: restrict delete if transactions exist — prefer soft `isActive=false`).
2. Credit deduction fails if `balance < abs(amount)`.
3. `referenceId` + `type` used for purchase idempotency (unique partial index planned when payments go live).

## Migrations

Initial migration: `apps/api/prisma/migrations/20261109120000_phase1_foundation`.
