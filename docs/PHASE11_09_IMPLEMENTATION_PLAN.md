# Phase 11.09 — Implementation Plan (Custom Voice Architecture)

**Research date:** 2026-11-11  
**Status:** Proposal only — no defaults, credentials, migrations, or live provider calls in Phase 11  
**Operator approval required** before enabling any live custom-voice provider

## Recommended architecture direction (pending approval)

1. **Near-term personal custom voice:** ElevenLabs Instant Voice Cloning (reuse existing adapters).  
2. **Keep:** OpenAI built-in Speech TTS for non-cloning paths until Realtime migration.  
3. **Keep:** `test` / `mock_custom` providers for CI.  
4. **Parallel track:** Confirm OpenAI recording-voice eligibility; plan Realtime speech capture before 2027-01-06.  
5. **Backup:** PlayHT/PlayAI adapter only if ElevenLabs declined.  
6. **Do not:** Onboard Resemble for commercial TTS.

## Reuse (already in codebase)

| Asset | Location |
|---|---|
| Speech interface | `SpeechGenerationProvider` in `apps/api/src/services/ai/types.ts` |
| Voice training interface | `VoiceTrainingProvider.trainVoice` |
| Registry | `apps/api/src/services/ai/registry.ts` |
| ElevenLabs speech + train + delete | `elevenlabs.provider.ts` |
| OpenAI built-in speech | `openai.speech.provider.ts` |
| Voice profiles + READY + prefs | `voice.service.ts` + `packages/shared/src/schemas/voices.ts` |
| Video Studio READY gate | `requireReadyPersonalCustomVoice` in video module |
| Jobs | `VOICE_TRAINING`, `VOICE_PREVIEW`, scene audio jobs |
| Storage | existing storage abstraction |
| Credits | `CREDIT_COST_VOICE_TRAINING`, `CREDIT_COST_VOICE_PREVIEW`, scene credit costs |

## Normalized capability surface (extend adapters; do not leak to frontend)

Extend provider adapters (not frontend DTOs) with capability discovery:

```ts
type CustomVoiceCapabilities = {
  requiresSeparateConsentAudio: boolean;
  maxSampleSeconds: number;
  supportedSampleMimeTypes: string[];
  supportsNativeSpeed: boolean;
  supportsNativeStability: boolean;
  supportsNativeSimilarity: boolean;
  supportsNativeStyle: boolean;
  supportsPitch: boolean; // false unless native
  supportsDelete: boolean;
  maxVoicesHint?: number; // e.g. OpenAI 20/org
};
```

Provider-specific methods stay inside adapters:

- `submitConsentRecording` (OpenAI; no-op/validate for others)
- `createCustomVoice({ consent?, samples[] })`
- `getCustomVoiceStatus`
- `preview` → reuse `generateSpeech`
- `deleteCustomVoice`
- `validateNarrationSettings`

Frontend continues to see: upload → status → READY → preview → Video Studio.

## Environment variables (names only — do not set secrets here)

Existing (reuse):

- `AI_DEFAULT_SPEECH_PROVIDER` = `test` | `openai` | `elevenlabs` | …
- `AI_DEFAULT_VOICE_TRAINING_PROVIDER` = `test` | `elevenlabs` | (future `openai_custom` / `playht`)
- `OPENAI_API_KEY`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`
- `ELEVENLABS_API_KEY`, `ELEVENLABS_TTS_MODEL`
- `CREDIT_COST_VOICE_TRAINING`, `CREDIT_COST_VOICE_PREVIEW`

Proposed additions (only after approval; do not add to `.env` defaults in Phase 11):

- `OPENAI_CUSTOM_VOICE_ENABLED=false`
- `OPENAI_VOICE_CONSENT_PHRASE` (server copy of official phrase for validation UX)
- `PLAYHT_API_KEY` / `PLAYHT_USER_ID` (if PlayHT chosen)
- `AI_CUSTOM_VOICE_PROVIDER` (optional explicit override separate from built-in speech)

**Do not** change current defaults away from `test` / existing OpenAI speech settings in this phase.

## API route requirements (proposal)

| Route / job | Change |
|---|---|
| Voice sample upload | Provider-specific duration/MIME validation |
| Consent upload (new if OpenAI) | Separate artifact; reject expressive script as consent |
| `VOICE_TRAINING` job | Call live `trainVoice` / createCustomVoice when operator-enabled |
| Preview | Use stored `providerVoiceId` only |
| Delete voice profile | Cascade provider delete when supported |
| Video scene audio | Resolve READY personal `providerVoiceId`; **no** built-in fallback |

## Voice profile changes (prefer soft schema)

Prefer metadata JSON fields before a Prisma migration:

- `provider` / `providerVoiceId` (already)
- `consentArtifactKey` (OpenAI)
- `sampleArtifactKeys[]`
- `providerStatus` (`queued` | `ready` | `failed`)
- `narrationSettings` (already partially present)

Only migrate if soft metadata is insufficient — document independently if required.

## Consent workflow

### ElevenLabs path
1. App consent checkbox (existing).  
2. Sample recording(s) per IVC guidance.  
3. `trainVoice` → store voice_id → READY.

### OpenAI path (if approved + eligible)
1. App consent checkbox.  
2. **Separate** consent audio with **exact OpenAI phrase**.  
3. Separate sample ≤ 60s.  
4. Voice consent API + voice create API.  
5. Store voice_id → READY.  
6. Speech via Realtime-capable path (migration plan in PHASE11_06).

## Background jobs

- Keep `VOICE_TRAINING` / `VOICE_PREVIEW` job types.  
- Add failure taxonomy: `CONSENT_INVALID`, `SAMPLE_INVALID`, `PROVIDER_ELIGIBILITY`, `PROVIDER_QUOTA`, `PROVIDER_ERROR`.  
- Retry only idempotent create where provider supports safe retries; otherwise mark failed and require user re-submit.

## Audio storage & voice ID lifecycle

1. Upload samples to private storage.  
2. Provider create.  
3. Persist `providerVoiceId`.  
4. Optional purge of raw samples per policy.  
5. Preview/scene audio stored as scene assets.  
6. On delete: provider delete + DB soft/hard delete + storage cleanup.

## Narration controls

Map AAS prefs only to **native** provider fields (see PHASE11_05). Unsupported prefs must be rejected or labeled “post-process / instructional,” never silently ignored as if applied.

## Video Studio integration

Already gated on READY personal custom voice. After live provider enablement:

1. Resolve owner’s READY profile.  
2. Pass `providerVoiceId` into speech provider.  
3. Same voice across all scenes.  
4. Fail closed if voice missing/deleted — no built-in fallback.

## Credit handling

- Keep AAS credits independent of provider invoices.  
- Charge training/preview/scene credits as today.  
- Do **not** change credit prices in Phase 11.

## Failure handling

| Failure | UX |
|---|---|
| Provider not configured | Clear config message (existing pattern) |
| Eligibility denied (OpenAI) | “Custom voices require organization approval” |
| Consent mismatch | Ask to re-record exact phrase |
| Sample too long/short | Provider-specific validation message |
| TTS failure mid-video | Scene job failed; allow retry without switching voices |

## Testing strategy

### Safe local (Phase 11)
- Voice Studio / Video Studio / registry / readiness / speech unit tests with `test` providers  
- Typecheck / build  
- No network AI calls

### Post-approval gated live
- Controlled live tests behind env flags (pattern already used for OpenAI/ElevenLabs)  
- IVC create → preview → scene audio → FFmpeg  
- Delete voice cleanup  
- Never run in CI without secrets

## Explicit non-goals for this phase

- No real credentials  
- No provider default changes  
- No paid API calls  
- No DB migrations  
- No removal of ElevenLabs adapter  
- No replacement of OpenAI built-in TTS
