# UI Redesign 02 — Design System

**Direction:** Obsidian Gallery — quiet luxury workspace  
**Inspo anchors:** Artforum (monochrome + blush utilitarian accent), MCKP (void-black precision), Grailed (high-contrast editorial chrome)

## Brand identity (v2 premium)

- Name: AI Affiliate Suite  
- Fonts: **Syne** (display) + **Manrope** (UI)  
- Void-black flush sidebar + cool stone canvas (not cream/teal)  
- Primary accent blush `#c45d7a` (Artforum-inspired)  
- Structure: full-bleed shell, hairline rules, sharp geometry  
- Primary CTAs: ink black (not teal)

## Tokens (`apps/web/src/index.css`)

### Surfaces
| Token | Value | Use |
|-------|-------|-----|
| `paper` | `#f3f4f7` | Cool stone canvas |
| `paper-deep` | `#e7e9ee` | Depth |
| `mist` | `#eceef2` | Soft fills |
| `surface` | `#ffffff` | Cards / panels |
| `sidebar` | `#050506` | Void rail |
| `sidebar-active` | `rgba(255,255,255,0.1)` | Active nav fill |
| `line` / `line-strong` | cool gray borders | Dividers |

### Text
| Token | Use |
|-------|-----|
| `ink` `#0a0a0c` | Primary |
| `ink-soft` | Secondary |
| `ink-muted` | Eyebrows / meta |

### Accents & status
| Token | Use |
|-------|-----|
| `accent` `#c45d7a` | Blush accent (nav mark, badges, focus) |
| `accent-strong` / `accent-soft` | Hover / soft fills |
| `ok` / `warn` / `danger` / `info` | Status |

### Shape & elevation
- Sharp system: `sm`–`xl` only; panel radius `0`  
- Prefer hairline borders over soft multi-layer shadows  
- Focus ring uses blush accent  

### Typography utilities
- `.font-display` — Syne page/section titles  
- `.page-title` — tight tracking display  
- `.page-desc` — supporting copy  
- `.eyebrow` — uppercase tracked labels  

### Motion
- Short transitions; `prefers-reduced-motion` respected  

## Themes

Primary theme is **light cool stone + void rail**. No incomplete dark-mode toggle.

## Shared components

| Component | Path |
|-----------|------|
| PageHeader | `components/studio/page-header.tsx` |
| EmptyState | `components/studio/empty-state.tsx` |
| MetricCard | `components/studio/metric-card.tsx` |
| SectionTabs | `components/studio/section-tabs.tsx` (underline tabs) |
| LoadingBlock | `components/studio/loading-block.tsx` |
| Button / Card / Badge | sharper ink/blush system |

## Anti-patterns avoided

- Warm cream + forest teal cluster  
- Purple AI dashboards  
- Neon / heavy glass / oversized soft cards  
- Fake analytics charts  
