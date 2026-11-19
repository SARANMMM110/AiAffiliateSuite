# Phase 11.05 — Voice Quality Capability Matrix

**Research date:** 2026-11-11  
**Rule:** Distinguish native parameters vs prompt/instructions vs post-processing vs unsupported. Saved AAS preferences are not synthesis controls until mapped to a provider parameter.

| Desired control | OpenAI | ElevenLabs | PlayHT / PlayAI | Resemble |
|---|---|---|---|---|
| Narration style | Instruction / prompt (Realtime & instruction-capable models) | PARTIAL — `style` + prompting | PARTIAL — style guidance docs | NOT VERIFIED |
| Tone | Instruction | PARTIAL — style / tags | PARTIAL — emotion/style | NOT VERIFIED |
| Emotion | Instruction | PARTIAL — model-dependent audio tags | PARTIAL — `emotion` | NOT VERIFIED |
| Speaking speed | Native on Speech API (`speed`); Realtime via instructions | Native `speed` | NOT VERIFIED as dedicated param | NOT VERIFIED |
| Pitch | Unsupported as native slider; instruction/post-process only | Unsupported as native slider | NOT VERIFIED | NOT VERIFIED |
| Stability | Unsupported | Native `stability` | NOT VERIFIED | NOT VERIFIED |
| Expressiveness | Instruction | PARTIAL — `style` | PARTIAL | NOT VERIFIED |
| Pause length | Prompt / SSML-ish / post-process | Prompt / audio tags / post-process | Prompt / post-process | NOT VERIFIED |
| Pronunciation | Instruction; limited structured control | Native pronunciation dictionaries | NOT VERIFIED | NOT VERIFIED |
| Word emphasis | Instruction / post-process | PARTIAL — tags / prompting | NOT VERIFIED | NOT VERIFIED |
| Voice similarity | Implicit clone quality; no user slider | Native `similarity_boost` | Implicit clone quality | NOT VERIFIED |

## Mapping guidance for AAS narration preferences

| AAS preference field | Safe mapping target |
|---|---|
| `speakingSpeed` | ElevenLabs `speed`; OpenAI Speech `speed` while available |
| `stability` | ElevenLabs `stability` only |
| `expressiveness` / `style` | ElevenLabs `style` or OpenAI instructions |
| `tone` / `emotion` | Provider instructions or PlayHT emotion if verified |
| `pitch` | Do **not** expose as native until a provider offers it; optional FFmpeg post-process with clear UX labeling |
| `pronunciationHints` | ElevenLabs dictionaries or instruction text |

## Anti-patterns (explicit)

1. Do not claim OpenAI has a stability or pitch slider.  
2. Do not claim ElevenLabs IVC is professional dedicated training.  
3. Do not treat saved JSON prefs as evidence the provider applied them.  
4. Do not silently remap unsupported prefs to built-in OpenAI voices.
