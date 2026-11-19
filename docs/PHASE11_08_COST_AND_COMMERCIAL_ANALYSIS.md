# Phase 11.08 — Cost and Commercial Analysis

**Research date:** 2026-11-11  
**Rule:** Do not invent prices. Separate provider bills from AAS credits.

## Cost layers (must stay separate)

1. **Provider subscription** — monthly/annual plan seat  
2. **Provider voice creation** — clone/PVC fees if any  
3. **Provider speech generation** — characters/minutes/tokens  
4. **AAS internal credits** — product metering (unchanged this phase)

## OpenAI

| Layer | Model |
|---|---|
| Subscription | Standard API billing; custom voices may require sales eligibility |
| Voice creation | Confirm with OpenAI sales/docs at enablement time — do not invent |
| Speech generation | Usage-based by model; Speech models shutting down 2027-01-06; Realtime pricing differs |
| Org limit risk | Max 20 recording-based voices / org → multi-tenant cost/scale issue |
| Official pricing | https://openai.com/api/pricing/ (confirm live) |
| Custom voices | https://developers.openai.com/api/docs/guides/custom-voices |

## ElevenLabs

| Layer | Model |
|---|---|
| Subscription | Plan tiers (Starter/Creator/Pro/etc.) |
| Voice creation | IVC typically included by plan limits; PVC may be higher-tier |
| Speech generation | Character-based usage |
| Official pricing | https://elevenlabs.io/pricing |
| Commercial | Paid plan + terms required for commercial narration |

## PlayHT / PlayAI

| Layer | Model |
|---|---|
| Subscription | Plan-based |
| Voice creation | Instant clone subject to plan limits — confirm current docs |
| Speech generation | Usage/characters or minutes — confirm live pricing |
| Official pricing | https://playht.co/pricing |

## Resemble AI

| Layer | Model |
|---|---|
| Commercial TTS | Not suitable — hosted generative voice products archived |
| Pricing | Do not model as a TTS vendor for AAS |

## Business evaluation (qualitative, no invented $)

| Factor | OpenAI | ElevenLabs | PlayHT | Resemble |
|---|---|---|---|---|
| Time-to-production for personal Video Studio | Slow (eligibility + Realtime) | Fastest with existing adapters | Medium (new adapter) | Blocked |
| Multi-user voice scale | Constrained (20/org) | Plan-scaled | Plan-scaled | N/A |
| OpenAI-centric preference | Highest | Adds second vendor | Adds second vendor | N/A |
| Migration debt | High (Realtime by 2027) | Low for custom path | Low–medium | N/A |
| Commercial clarity | Sales-dependent for custom | Generally clear on pricing page | Confirm current | Poor for TTS |

## Operator confirmation required

Before purchasing anything:
1. Confirm OpenAI custom-voice eligibility with OpenAI.  
2. Compare live ElevenLabs vs PlayHT plan limits against expected monthly narration characters.  
3. Keep AAS credit prices independent of provider invoices.
