# OpenAI-Only Migration Plan — Review

Date: 2026-11-10  
Reviewed documents:
- `docs/OPENAI_ONLY_PROVIDER_AUDIT.md`
- `docs/OPENAI_ONLY_MIGRATION_PLAN.md`

Method: Cross-check both documents against current source under `apps/api` and `apps/web`.  
**Audit only** — no application source changes, no env changes, no provider default flips, no paid API calls, no adapter removal.

---

## Verdict

**READY FOR IMPLEMENTATION** for the OpenAI Images + built-in-speech path, subject to the plan amendments in §10 (treat this review as the approved delta).

**Not ready** for Voice Studio cloning parity — that remains a separate product decision (defer / redesign / eligibility-gated OpenAI custom voice). Do not implement cloning work in the first cutover.

---

## 1. Verification results

### 1.1 Every fal.ai dependency and exact files

| File | Role | Confirmed |
|------|------|-----------|
| `apps/api/src/services/ai/fal.image.provider.ts` | Live HTTP client (`fal.run` + `queue.fal.run`); SSRF-hardened download | Yes |
| `apps/api/src/services/ai/fal.image.provider.test.ts` | Unit/safety tests | Yes |
| `apps/api/src/services/ai/fal.image.controlled-live.test.ts` | Gated live smoke (PREPARED; needs `FAL_KEY`) | Yes |
| `apps/api/src/services/ai/registry.ts` | `AI_DEFAULT_IMAGE_PROVIDER=fal` → `createFalImageProvider()` | Yes |
| `apps/api/src/config/env.ts` | `FAL_KEY`, `FAL_IMAGE_MODEL` (default `fal-ai/flux/schnell`) | Yes |
| `apps/api/src/services/ai/provider-messages.ts` | `IMAGE_NOT_CONFIGURED` points at fal | Yes |
| `apps/api/src/modules/videos/video.service.ts` | Hardcoded NOT_CONFIGURED copy mentions fal/`FAL_KEY` | Yes |
| `apps/api/src/services/ai/live-providers.gated.test.ts` | fal not-configured + live pointer | Yes |
| `.env.example` | Documents `FAL_KEY` / `FAL_IMAGE_MODEL` | Yes |
| `docs/PHASE4_5_*.md` (+ older Phase 3 docs) | Historical fal guidance | Yes (docs only) |

**Not present:** `@fal-ai/*` npm packages — fal is raw `fetch` only.  
**Runtime today:** image default in local `.env` is `test`; `FAL_KEY` absent → fal path unused at runtime.

### 1.2 Every ElevenLabs dependency and exact files

| File | Role | Confirmed |
|------|------|-----------|
| `apps/api/src/services/ai/elevenlabs.provider.ts` | TTS + Instant Voice Clone + `deleteElevenLabsVoice` | Yes |
| `apps/api/src/services/ai/registry.ts` | speech=`elevenlabs`; voiceTraining=`elevenlabs` only (no openai enum) | Yes |
| `apps/api/src/config/env.ts` | `ELEVENLABS_API_KEY`, `ELEVENLABS_TTS_MODEL`; voice-training enum = `stub\|test\|elevenlabs` | Yes |
| `apps/api/src/modules/voices/voice.service.ts` | Training via registry; delete special-cases `providerKey === "elevenlabs"`; training error copy names ElevenLabs | Yes |
| `apps/api/src/modules/videos/video.service.ts` | Speech NOT_CONFIGURED copy mentions `elevenlabs\|openai` | Yes |
| `apps/api/src/services/ai/provider-messages.ts` | `SPEECH_NOT_CONFIGURED`, `VOICE_TRAINING_NOT_CONFIGURED` | Yes |
| `apps/api/src/services/ai/live-providers.gated.test.ts` | ElevenLabs not-configured + gated live TTS | Yes |
| `apps/web/src/pages/voice-studio-page.tsx` | Consent + sample + train + preview UX (API-agnostic; backend ElevenLabs-shaped) | Yes |
| `.env.example` | `ELEVENLABS_*` documented | Yes |

**Not present:** official ElevenLabs SDK package — raw `fetch` + `xi-api-key`.  
**Runtime today:** speech + voiceTraining = `test` in local `.env`.

### 1.3 Can OpenAI Images implement the existing image-provider interface?

**Yes.**

Interface contract (`apps/api/src/services/ai/types.ts`):

```text
generateImage({ prompt, width?, height?, referenceImageKey? })
  → { mimeType, bytes, storageKeyHint, usage }
```

- Downstream (`processSceneImage`) only needs bytes + MIME → storage → `generatedAsset` → `scene.imageAssetId`.
- Registry already reserves `AI_DEFAULT_IMAGE_PROVIDER=openai` but returns a stub with `isConfigured() === false` and throws `NOT_CONFIGURED` (`registry.ts` lines 76–89). **No `openai.image.provider.ts` exists yet.**
- Prefer `b64_json` in the new adapter (avoids fal-style remote URL download / SSRF surface).
- **Size note:** scene jobs request `1280×720`. fal passes `{ width, height }` through; OpenAI GPT Image APIs typically use discrete size enums — adapter must map nearest supported size. FFmpeg/render does not require exact pixel match if assets remain valid images.
- `referenceImageKey` / edits: unused by fal path today; optional later via Images edits API.

### 1.4 Scene image jobs, storage, credits, FFmpeg — can they remain unchanged?

| Layer | Remains unchanged? | Notes |
|-------|--------------------|-------|
| Credit debit at enqueue / refund on fail | **Yes** | `CREDIT_COST_SCENE_IMAGE` + refund path in `processSceneImage` is provider-agnostic |
| Asset storage + ownership | **Yes** | Uses `image.bytes` / `image.mimeType` + `extensionForMime` |
| Scene association (`imageAssetId`) | **Yes** | Unchanged |
| Batch scene assets | **Yes** | Calls `processSceneImage` / `processSceneAudio` |
| FFmpeg render | **Yes** | Reads stored image/audio assets; MIME/extension helpers already cover png/jpeg/webp + mp3/wav |
| Operator error strings | **Cosmetic change only** | Hardcoded fal messaging in `video.service.ts` / `provider-messages.ts` should be updated at cutover — not required for adapter to function |

**Conclusion:** Implementing a conforming OpenAI Images adapter does **not** require redesign of storage, credits, scene association, or FFmpeg.

### 1.5 Is OpenAI Speech already sufficient for planned workflows?

| Workflow | Sufficient today? | Evidence |
|----------|-------------------|----------|
| Scene narration TTS (built-in voice) | **Yes** | `openai.speech.provider.ts` + Phase 4.x app-level live path |
| Duration measurement + `.mp3` storage | **Yes** | `audio/mpeg` → `extensionForMime` → FFprobe duration |
| Voice preview with **built-in** OpenAI voice | **Partial** | Preview passes `providerVoiceId`; OpenAI speech **ignores `request.voiceId`** and always uses `OPENAI_TTS_VOICE` |
| Voice preview / narration of **cloned** ElevenLabs-style ids | **No** | Not equivalent; requires redesign or deferral |
| Voice training / cloning | **No** | `AI_DEFAULT_VOICE_TRAINING_PROVIDER` has no `openai` value; only ElevenLabs real backend |

**Amendment to plan:** Treat Speech as **LIVE-VERIFIED for built-in narration**, not as drop-in Voice Studio clone preview. Enabling `AI_DEFAULT_SPEECH_PROVIDER=openai` without a Voice Studio UX decision will make all previews/narration use the env built-in voice regardless of trained `providerVoiceId`.

### 1.6 Would changing image/speech defaults affect existing users?

| Change | Effect |
|--------|--------|
| Schema defaults (`env.ts`) | Currently **`stub`** for all AI slots — not what local `.env` uses |
| Local runtime (`.env`) | `text=openai`, `speech=test`, `image=test`, `voiceTraining=test`, `VIDEO_RENDERER=ffmpeg` |
| Flip `AI_DEFAULT_IMAGE_PROVIDER` → `openai` **before** adapter exists | Fail-closed (`isConfigured=false`) — scene images break until adapter ships |
| Flip image → `openai` **after** adapter + live verify | Real paid Images calls; same credit units; quality/latency differ from test PNG |
| Flip speech → `openai` | Real paid TTS; mp3 instead of test wav; **clone voice ids ignored** |
| Production | `NODE_ENV=production` rejects `test` providers — production must already use real/stub |

**Audit correction:** The audit’s “Current defaults” table describes **local `.env` overrides**, not Zod schema defaults (`stub`). Migration must not silently change either layer without approval.

**User impact:** Safe today because live image/speech are off. Cutover is an **explicit env change** with spend + behavior impact — keep as approved milestone, not automatic.

### 1.7 Voice cloning — redesign or defer?

**Defer (recommended) or redesign.** Do not silently swap.

Reasons confirmed in code + prior audit:
- Only real `voiceTraining` backend is ElevenLabs IVC.
- OpenAI recording custom voices are eligibility-gated; prompt-to-voice is GPT-Live-only (not current Speech path).
- Speech TTS models themselves deprecate toward Realtime (2027-01-06) — cloning on Realtime is a larger redesign.
- Delete path is ElevenLabs-specific.

Product options remain: built-in voice picker only | gated OpenAI custom voice project | keep ElevenLabs temporarily (conflicts with OpenAI-only goal).

### 1.8 Do proposed tests adequately cover regressions?

| Area | Plan coverage | Gap vs code |
|------|---------------|-------------|
| Non-live `pnpm test` | Good | Keep |
| Controlled-live skip when ungated | Good | Existing suites already skip |
| OpenAI image unit + gated live | Required / missing today | Must add |
| App-level scene-image live | Optional / good | Mirror `openai.scene-audio.controlled-live.test.ts` |
| Registry selection | Mentions update | **Today only asserts text selection** — must add openai speech/image selection cases before cutover |
| Credit debit/refund | Relies on existing hardening | Adequate if test providers remain default in CI |
| FFmpeg PNG+MP3 | Existing | Adequate |
| Voice preview under openai speech | Weak in plan | Add explicit test that built-in path works and document voiceId ignore |
| fal/ElevenLabs live | Plan retires after cutover | Keep adapters + tests until post-cutover PR |

**Overall:** Strategy is directionally adequate; expand registry selection tests and document the voiceId limitation before enabling speech default.

---

## 2. Confirmed implementation file list

### Milestone A — OpenAI Images (first implementation)

| Action | File |
|--------|------|
| **Create** | `apps/api/src/services/ai/openai.image.provider.ts` |
| **Create** | `apps/api/src/services/ai/openai.image.provider.test.ts` |
| **Create** | `apps/api/src/services/ai/openai.image.controlled-live.test.ts` |
| **Create** (optional app smoke) | `apps/api/src/services/ai/openai.scene-image.controlled-live.test.ts` |
| **Modify** | `apps/api/src/services/ai/registry.ts` (wire real OpenAI image provider) |
| **Modify** | `apps/api/src/config/env.ts` (`OPENAI_IMAGE_MODEL`, optional size helper envs) |
| **Modify** | `apps/api/src/services/ai/registry.selection.test.ts` (assert openai image selectable + configured) |
| **Modify** (messaging only) | `apps/api/src/services/ai/provider-messages.ts` |
| **Modify** (messaging only) | `apps/api/src/modules/videos/video.service.ts` (fal-specific NOT_CONFIGURED string) |
| **Modify** (docs only when approved) | `.env.example`, Phase reports |

### Milestone B — Enable defaults (approval-gated; no code required beyond env)

| Action | Target |
|--------|--------|
| Env only | `AI_DEFAULT_IMAGE_PROVIDER=openai` after LIVE-VERIFIED |
| Env only | `AI_DEFAULT_SPEECH_PROVIDER=openai` after Voice Studio scope decision |

### Milestone C — Voice Studio (separate; not in first PR)

| Action | File |
|--------|------|
| Decision-dependent | `voice.service.ts`, web Voice Studio, possible new OpenAI voice-training adapter, env enum `openai` for voice training |

### Do not touch in first PR

- `fal.image.provider.ts` (+ tests / controlled-live)
- `elevenlabs.provider.ts`
- Credit cost values
- FFmpeg renderer
- Production automatic default flips

---

## 3. Recommended implementation sequence

1. **Approve this review + Voice Studio scope = defer cloning** for v1 OpenAI-only cutover.  
2. Implement `openai.image.provider.ts` returning `ImageGenerationResult` (`b64_json` preferred).  
3. Unit tests (mocked fetch) + registry selection for `openai` image.  
4. Gated live: one Images call (`RUN_LIVE_AI_TESTS=1`).  
5. Optional gated app-level scene-image job (credits + storage + association).  
6. Update operator messaging away from fal (still leave fal adapter in tree).  
7. **Approved env cutover:** `AI_DEFAULT_IMAGE_PROVIDER=openai`.  
8. **Approved env cutover:** `AI_DEFAULT_SPEECH_PROVIDER=openai` only after documenting built-in-voice-only Voice Studio behavior (or shipping a built-in picker).  
9. Separate milestone: Voice cloning redesign / deferral UX.  
10. Later cleanup PR: remove fal/ElevenLabs adapters + env keys after soak.  
11. Separate phase: Speech → Realtime before 2027-01-06.

---

## 4. Dependencies that can be removed later

After OpenAI image LIVE-VERIFIED + speech on openai + Voice Studio decision executed:

| Removable later | Type |
|-----------------|------|
| `fal.image.provider.ts` + unit/live tests | Source |
| Registry branch `AI_DEFAULT_IMAGE_PROVIDER=fal` | Source |
| `FAL_KEY`, `FAL_IMAGE_MODEL` | Env schema + `.env.example` |
| `elevenlabs.provider.ts` | Source (only if Voice Studio no longer needs IVC) |
| Registry branches `speech=elevenlabs`, `voiceTraining=elevenlabs` | Source |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_TTS_MODEL`, `ELEVENLABS_TEST_VOICE_ID` | Env |
| fal/ElevenLabs gated live instructions in `live-providers.gated.test.ts` | Tests |
| Phase docs recommending fal/`FAL_KEY` as next step | Docs (supersede, don’t rewrite history) |

**No npm package uninstall** required for fal/ElevenLabs (none installed).

---

## 5. Dependencies that must remain

| Must remain | Why |
|-------------|-----|
| `OPENAI_API_KEY` (+ model/voice env vars) | Sole external AI credential |
| `openai.provider.ts` / `openai.speech.provider.ts` | Text + speech |
| New `openai.image.provider.ts` | Images |
| `test.*` / `stub.*` providers | CI + fail-closed |
| `types.ts` provider interfaces | Contract stability |
| Credit debit/refund + ownership checks | Product integrity |
| FFmpeg renderer + `FFMPEG_PATH` / `VIDEO_RENDERER` | Video output |
| `RUN_LIVE_AI_TESTS` gate | Prevent accidental spend |
| Storage / upload / signed media paths | Asset security |
| Creatomate optional path | Unrelated renderer; out of OpenAI-only scope (may keep or ignore) |

---

## 6. Test commands per milestone

> Do **not** set `RUN_LIVE_AI_TESTS=1` unless explicitly approved. Do not add `FAL_KEY` for OpenAI-only path.

### M0 — Baseline (before any implementation)

```bash
pnpm test
pnpm --filter @aas/api exec vitest run src/services/ai/registry.selection.test.ts
pnpm --filter @aas/api exec vitest run src/modules/credits/credit-hardening.test.ts
pnpm --filter @aas/api exec vitest run src/services/rendering/ffmpeg.provider-formats.test.ts
```

Confirm controlled-live suites **skip** when `RUN_LIVE_AI_TESTS` unset.

### M1 — OpenAI Images adapter (unit only)

```bash
pnpm --filter @aas/api exec vitest run src/services/ai/openai.image.provider.test.ts
pnpm --filter @aas/api exec vitest run src/services/ai/registry.selection.test.ts
pnpm --filter @aas/api exec vitest run src/services/ai/fal.image.provider.test.ts
pnpm test
```

### M2 — Gated OpenAI Images live (1 paid Images call; approval required)

```bash
# Requires OPENAI_API_KEY; RUN_LIVE_AI_TESTS=1; AI_DEFAULT_IMAGE_PROVIDER may be forced in-test
pnpm --filter @aas/api exec vitest run src/services/ai/openai.image.controlled-live.test.ts
```

### M3 — Optional app-level scene-image live (1 Images + credits)

```bash
pnpm --filter @aas/api exec vitest run src/services/ai/openai.scene-image.controlled-live.test.ts
```

### M4 — After image default cutover (still keep CI on test where appropriate)

```bash
pnpm test
# Re-check speech app path still green under openai if default flipped:
pnpm --filter @aas/api exec vitest run src/services/ai/openai.speech.controlled-live.test.ts
pnpm --filter @aas/api exec vitest run src/services/ai/openai.scene-audio.controlled-live.test.ts
```

### M5 — Post fal/ElevenLabs removal (future cleanup PR only)

```bash
pnpm test
# Ensure no imports remain; fal/elevenlabs suites deleted or permanently skipped
```

---

## 7. Risks and rollback strategy

| Risk | Severity | Mitigation / rollback |
|------|----------|------------------------|
| OpenAI Images size enum ≠ 1280×720 | Low–Med | Map nearest size; confirm FFmpeg still composites |
| Image model name deprecation (`gpt-image-1` already retired per prior audit) | Med | Pin `OPENAI_IMAGE_MODEL` from current docs at ship time; make env-configurable |
| Accidental live spend | High | Keep `RUN_LIVE_AI_TESTS` off; defaults stay `test` until approval |
| Flip image to openai before adapter ready | High | Fail-closed today; do not flip until LIVE-VERIFIED |
| Flip speech to openai breaks “cloned voice” expectations | High | Defer speech default **or** ship built-in picker + copy change first |
| Speech TTS shutdown 2027-01-06 | Med (near-term OK) | Track Realtime migration as separate phase |
| Leaving fal/ElevenLabs code selectable | Low | Acceptable until cleanup; avoid documenting them as recommended |
| Operator messages still say fal | Low | Update messaging in same PR as adapter wiring |

**Rollback (env-only, preferred):**

```env
AI_DEFAULT_IMAGE_PROVIDER=test
AI_DEFAULT_SPEECH_PROVIDER=test
# unset RUN_LIVE_AI_TESTS
```

Code rollback: revert adapter/registry PR; fal/ElevenLabs remain available until deliberately removed.

---

## 8. Corrections needed in the original migration plan / audit

Apply these as amendments (this review is the source of truth until the plan files are updated):

1. **Schema vs runtime defaults:** Zod defaults are `stub`, not `openai`/`test`. Audit §2 “Current defaults” reflects local `.env`, not schema. Say so explicitly.  
2. **Speech voiceId ignore is a cutover blocker for Voice Studio clone UX**, not a minor mapping note — call it out in sequence step 6/8.  
3. **File list additions:** `.env.example`; expand `registry.selection.test.ts` scope; optional speech provider change only if mapping built-in voices from `request.voiceId`.  
4. **No package.json fal/ElevenLabs deps** — removal is source/env only.  
5. **`IMAGE_NOT_CONFIGURED` in `provider-messages.ts` appears unused by modules** (video.service hardcodes its own string). Update **both** at messaging pass.  
6. **Phase 4.5 next-step (“add FAL_KEY”)** is superseded — OpenAI Images replaces that recommendation; do not execute fal live for OpenAI-only strategy.  
7. **Test gap:** Plan should require openai image **and** openai speech registry selection tests before enabling defaults.  
8. **Voice training enum:** Confirm plan text that `openai` is **not** in `AI_DEFAULT_VOICE_TRAINING_PROVIDER` today — adding it is Milestone C only.  
9. **Complexity unchanged:** Medium without cloning; High with cloning — confirmed.

None of these invalidate the architecture; they refine cutover safety.

---

## 9. Final recommendation

| Question | Answer |
|----------|--------|
| One `OPENAI_API_KEY` for intended product? | **Yes** for text + images (after adapter) + built-in speech + FFmpeg |
| Implement now? | **Yes — Images adapter first**, after this review is accepted |
| Change defaults now? | **No** — only after gated live verification + explicit approval |
| Remove fal/ElevenLabs now? | **No** — keep until post-cutover cleanup PR |
| Voice cloning in first wave? | **No — defer / redesign** |
| Paid API calls in this review? | **None performed** |

### Recommendation

**READY FOR IMPLEMENTATION**

Approved first wave: OpenAI Images adapter + unit/gated-live tests + messaging updates; keep fal/ElevenLabs adapters; keep all defaults unchanged until a separate cutover approval; defer Voice Studio cloning.
