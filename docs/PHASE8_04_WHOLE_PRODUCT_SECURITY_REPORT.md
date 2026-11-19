# Phase 8.4 — Whole-Product Security Report

Date: 2026-11-11  
Not a certification — engineering review with evidence.

---

## 1. Verified protections

| Area | Status | Notes |
|------|--------|-------|
| Password hashing (argon2id) | **PASS** | Auth module |
| Session cookies + CSRF | **PASS** | Middleware |
| Rate limits (auth + global + public email) | **PASS** | Env-configurable |
| IDOR / ownership (pages, videos, email, voices) | **PASS** | requireOwned* patterns |
| Video scene binding (fixed in 8.x) | **PASS** | Was High in Phase 6 |
| SSRF on product URL fetch | **PASS** | `assertSafePublicHttpUrl` |
| HTML sanitization (pages, email) | **PASS** | |
| Email webhook fail-closed | **PASS** | |
| Unsubscribe referrer mitigations | **PASS** | Residual bearer URL |
| Upload routes ownership | **PASS** | Download checks |
| Browser XSS probes (email) | **PASS** | phase7 |

---

## 2. Findings

| ID | Severity | Finding | Remediation this phase |
|----|----------|---------|------------------------|
| S1 | High | Scene/video mismatch on image/audio jobs | **Fixed** |
| S2 | High | Missing video job idempotency (double debit) | **Mitigated** (in-flight keys) |
| S3 | Medium | FFmpeg hang pins worker | **Fixed** (timeout) |
| S4 | Medium | Unsubscribe capability URL | Documented residual |
| S5 | Medium | No Git → weaker change control | Ops blocker |
| S6 | Low | `COOKIE_SECURE=false` default | Production must set true |
| S7 | Info | Payments stub — no card data | N/A |

---

## 3. Unresolved risks

- Live AI key leakage via logs: monitor provider error messages in production.  
- S3 public URL misconfiguration if STORAGE_PROVIDER=s3 without review.  
- Capability-URL unsubscribe tokens.

---

## 4. Status

**PASS** for local/staging security posture with documented residuals. Not a formal audit certification.
