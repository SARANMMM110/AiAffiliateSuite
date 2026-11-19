# Phase 7.4 — Email Delivery Integration Report

Date: 2026-11-10

## Scope
Provider abstraction, mock + SMTP scaffold, queue via BackgroundJob, pre-send suppression, unsubscribe tokens, webhooks, tracking.

## Implemented
- `EmailDeliveryProvider` interface; **mock** default; SMTP scaffold refuses live unless `EMAIL_LIVE_DELIVERY_ENABLED=true` (still not network-activated).
- Separate marketing vs transactional registry selectors.
- `EMAIL_SEND` jobs with idempotency keys; duplicate delivery prevention; permanent vs transient failure handling.
- Re-check marketing eligibility immediately before send.
- Opaque unsubscribe tokens; public GET/POST unsubscribe; List-Unsubscribe headers on mock send.
- Webhook ingest with optional `EMAIL_WEBHOOK_SECRET`, event dedupe via `providerEventId`.
- Open pixel + click redirect with http(s)-only URL validation.

## Config (defaults)
`EMAIL_*_PROVIDER=mock`, `EMAIL_LIVE_DELIVERY_ENABLED=false`. Documented in `.env.example`.

## Tests
Campaign mock send + unsubscribe in `email.test.ts`. **PASS**. No real emails sent.

## Limitations / BLOCKED for live
- Provider vendor selection pending.
- SMTP transport not wired to a real library (intentional).
- Do not enable live delivery without separate approval.

## Status
**PASS** for mock architecture; **BLOCKED** for live provider verification.
