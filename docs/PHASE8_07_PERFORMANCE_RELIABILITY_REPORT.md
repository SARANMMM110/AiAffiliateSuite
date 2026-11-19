# Phase 8.7 — Performance and Reliability Report

Date: 2026-11-11  
No destructive stress tests performed.

---

## 1. Observations

| Area | Finding | Priority |
|------|---------|----------|
| Web bundle | ~542 kB JS gzip ~160 kB — warning >500 kB | Low |
| Job worker | Single-threaded poll; FFmpeg now timed out | High mitigated |
| Video default 5 scenes | Render can exceed 2 minutes locally | Medium |
| Email campaign dispatch | Loops recipients; status rechecked mid-loop (7.9) | OK |
| List APIs | Often capped (50–100); not cursor-paginated everywhere | Medium at scale |
| Playwright serial suite | Needs elevated rate limits | Documented |

---

## 2. Reliability improvements this phase

- FFmpeg/ffprobe child-process timeout (`FFMPEG_RENDER_TIMEOUT_MS`).  
- Video job in-flight idempotency.  
- Scene ownership binding.

---

## 3. Unverified

- Load testing / concurrent users.  
- Memory profile under large uploads.  
- Multi-instance job locking under horizontal scale.

---

## 4. Status

**PARTIAL** — acceptable for staging workloads; scale testing still required before high traffic.
