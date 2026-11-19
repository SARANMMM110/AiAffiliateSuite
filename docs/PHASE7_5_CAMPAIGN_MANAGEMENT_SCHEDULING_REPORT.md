# Phase 7.5 — Campaign Management & Scheduling Report

Date: 2026-11-10

## Implemented
- Distinct `EmailCampaign` model (not generic `Campaign`).
- CRUD, duplicate, delete draft, lifecycle transitions DRAFT→SCHEDULED/QUEUED→SENDING→COMPLETED (+ PAUSED/CANCELLED/FAILED).
- Audience: lists, segments, tags, explicit subscribers; union + unique; eligibility estimate.
- Schedule with future `scheduledAt` + timezone; worker dispatches due schedules.
- Send now via `EMAIL_CAMPAIGN_DISPATCH` → per-recipient `EMAIL_SEND` with idempotency `campaign:id:subscriber:id`.
- SMTP+live-disabled refuses send rather than silently claiming success.

## Tests
Audience estimate + mock send path. **PASS**.

## Limitations
- Pause mid-flight does not cancel already-queued child sends (stops new dispatch).
- Timezone stored; schedule comparison uses server UTC instant of `scheduledAt`.

## Status
**PASS** (mock delivery).
