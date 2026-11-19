# UI Redesign 00 — Inspo Research

**Date:** 2026-11-11  
**Tooling:** Inspo MCP (`user-inspo`) — verified connected (`namespaceStatus: ready`)  
**Tools used:** `get_filters`, `recommend`, `search_screens` (×2), `get_screen` (×5), `find_by_color`, `compare`

## Creative brief used

> Premium SaaS creative workspace for AI affiliate marketers: editorial intelligence meets premium creative studio. Dark green sidebar, warm light workspace, serif display typography, refined dashboards, professional editors, campaign management, media libraries. Calm / serious / warm. Avoid neon, glassmorphism, and generic AI purple dashboards.

**Macrostructure preference:** `split-studio` (editors + libraries) with selected ecosystem-index / catalogue patterns for hubs.

## Genre evidence (from `recommend`)

| Axis | Consensus | Notes |
|------|-----------|--------|
| Paper band | light (57%) / mid (43%) | Warm paper, not stark white |
| Display class | grotesk-sans dominant (71%) | We **intentionally keep Instrument Serif** for display — against genre gravity for distinctiveness, justified by existing AAS brand |
| Accent hue | warm (64%) | Aligns with teal-green brand; warm ochre secondary accents acceptable |

## Selected references (7)

### 1. Substack — `substack-com`
- **URL:** https://substack.com  
- **Why effective:** App-like rail + light content workspace; deep teal hero surfaces; calm editorial productivity. Palette Δ 0.004 from AAS `#0f6b5c`.  
- **Patterns:** Left navigation rail, content-first center column, repeated micro-actions, green identity blocks.  
- **Typography:** Spectral + system UI — serif for editorial moments, sans for chrome.  
- **Palette:** `#fa631c`, `#046c5c`, `#f6b081`, `#5fa399`, `#92bfbd`  
- **Adopt:** Teal identity surfaces; calm feed/workspace hierarchy; clear primary actions.  
- **Do not adopt:** Orange as primary brand; marketing Create CTA density; social feed metaphor.

### 2. Christoph Rauscher — `christophrauscher-de`
- **URL:** https://christophrauscher.de  
- **Why effective:** Hard editorial hierarchy, warm ochre + ink, refined serif display.  
- **Patterns:** Split composition, hairline rules, restrained chrome, large type scale jumps.  
- **Typography:** GT Alpina + Faktum.  
- **Palette:** `#ab5b04`, `#cc9c64`, `#72350e`, `#8c8484`, `#e6e2db`  
- **Adopt:** Type contrast; warm paper neutrals; section rules; sparse decoration.  
- **Do not adopt:** Portfolio diptych as app IA; photography-first heroes inside product UI.

### 3. Arcway Product — `arcway-ai--product`
- **URL:** https://arcway.ai/product  
- **Why effective:** Airy SaaS editorial luxury; serif headlines; product UI overlay in soft workspace.  
- **Patterns:** Sticky minimal nav; floating typography; soft radius product frames.  
- **Typography:** JAF Lapture Display + geometric sans.  
- **Palette:** `#5c9cbc`, `#d5d991`, `#643c1c`, `#917f64`, `#ccdcc2`  
- **Adopt:** Breathing room; soft product surfaces; restrained accent on CTAs.  
- **Do not adopt:** Marketing marquee-hero as dashboard layout; lime accent as brand.

### 4. Later — `later-com`
- **URL:** https://later.com/  
- **Why effective:** Creator/campaign SaaS with calm earth tones and clear campaign CTAs.  
- **Patterns:** Split studio; strong hierarchy between insight copy and action.  
- **Typography:** Compressed display sans + Inter Tight.  
- **Palette:** `#fa410a`, `#e8a592`, `#254c64`, `#5986a7`, `#d4b4a4`  
- **Adopt:** Campaign-oriented language hierarchy; spacious library layouts.  
- **Do not adopt:** Diagonal clipped hero imagery; orange as primary accent; landing-page asymmetry inside editors.

### 5. Persephone — `persephone-bio`
- **URL:** https://persephone.bio  
- **Why effective:** Warm cream field + elegant serif; soft premium trust.  
- **Patterns:** Split studio; pill nav overlay; clear CTA contrast.  
- **Typography:** Bookmania + CircularXX.  
- **Palette:** `#e2541d`, `#e8c494`, `#93320a`, `#a5825e`, `#a0bccc`  
- **Adopt:** Warm linen workspace; editorial italics for emphasis; soft elevated cards.  
- **Do not adopt:** Crimson brand; ecommerce product hero; fully pill-everything chrome.

### 6. Prisma — `prisma-io` (color-adjacent)
- **URL:** https://prisma.io  
- **Why effective:** Precise teal SaaS; technical clarity without neon AI tropes.  
- **Patterns:** Strong single accent; code/tool surfaces; feature cards with purpose.  
- **Adopt:** Teal CTA discipline; crisp borders; developer-trust density for ledger/admin.  
- **Do not adopt:** Cool-only palette; particle decoration; marketing-only bento as app shell.

### 7. Smithsonian Magazine — `smithsonianmag-com` (color-adjacent)
- **URL:** https://smithsonianmag.com  
- **Why effective:** Editorial authority with sage/teal accents and clear metadata hierarchy.  
- **Patterns:** Category labels, display titles, bylines/meta rows.  
- **Adopt:** Eyebrow labels; meta typography; content-first reading layouts (Write / Email).  
- **Do not adopt:** Magazine subscribe chrome; photographic full-bleed inside CRUD tools.

## Compare summary (`christophrauscher-de`, `arcway-ai--product`, `later-com`, `persephone-bio`)

- **Shared:** editorial style, light register.  
- **Spacing:** Later shows densest productive scale (8–96+); Christoph uses larger architectural steps.  
- **Radius:** Mixed — prefer a *small* intentional radius scale (not over-rounded pills).  
- **Container:** ~1392–1440px — AAS shell already near this (`max-w-[1400px]`).

## AAS design synthesis (inspiration, not copy)

| Decision | Source inspiration | AAS expression |
|----------|--------------------|----------------|
| Dark green identity rail | Substack teal + existing AAS ink sidebar | Deep green sidebar, light workspace |
| Warm paper field | Persephone / Christoph neutrals + existing mist/paper | Refined paper/mist tokens |
| Serif display + sans UI | Arcway / Persephone / existing Instrument Serif + DM Sans | Keep fonts; tighten hierarchy |
| Calm campaign libraries | Later | Spacious list/filter/empty patterns |
| Precise accent discipline | Prisma / Substack | Teal primary; warm secondary only for warnings/highlights |
| Editorial meta labels | Smithsonian | Uppercase tracking eyebrows, quiet metadata |

## Explicitly rejected

- Purple/indigo AI SaaS gradients  
- Neon / heavy glow / glassmorphism stacks  
- Oversized fake analytics charts  
- Decorative bento grids with no data  
- Copying any reference layout or branding verbatim  

## Tool call log

1. `GetDynamicTools(namespace=user-inspo)` — schemas confirmed  
2. `get_filters` — filter enums  
3. `recommend(brief=…, macrostructure=split-studio, mode=light, vibe=serious, color=warm)`  
4. `search_screens(editorial + saas + warm + luxe)`  
5. `search_screens(creator + split-studio + calm)`  
6. `get_screen` × `christophrauscher-de`, `arcway-ai--product`, `later-com`, `substack-com`, `persephone-bio`  
7. `find_by_color(#0f6b5c)` — brand-adjacent exemplars  
8. `compare` on four shortlisted light editorial sites  
