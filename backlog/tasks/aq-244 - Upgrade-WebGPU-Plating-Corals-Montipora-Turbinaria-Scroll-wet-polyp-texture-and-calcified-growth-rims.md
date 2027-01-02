---
id: AQ-244
title: >-
  Upgrade WebGPU Plating Corals (Montipora & Turbinaria Scroll) wet polyp
  texture and calcified growth rims
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 16:28'
updated_date: '2027-01-02 16:45'
labels:
  - webgpu
  - coral
  - photorealism
dependencies: []
priority: high
type: enhancement
ordinal: 94000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Address Round-4 blind photorealism audit findings on terracotta Montipora shelves and olive-gold Turbinaria scroll corals: replace dry matte clay/papier-mache plates with hydrated velvety micro-polyp surfaces, wet underwater mucus sheen, organically feathered calcified growth edges, and irregular raised fleshy Turbinaria polyp cups on WebGPU.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Terracotta Montipora plates show wet velvety living coenosarc sheen, visible coral-apricot micro-polyp rosettes, concentric calcareous growth striations, and an organically feathered pale-cream growth margin.
- [x] #2 Olive-gold Turbinaria scroll shelves show hydrated olive-bronze tissue sheen, organically varied raised golden-yellow fleshy polyp cups, and a luminous pale-gold calcified growing rim.
- [x] #3 All automated montipora, scroll-polyp, and terrace tests plus npm run typecheck and npm run build pass with zero console errors in 1440x900 and 402x874 WebGPU Max and 1440x900 WebGL fallback.
- [x] #4 Pixel-registered before/after WebGPU Max Zen-mode comparison images are committed and embedded in the PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Enrich Montipora rosette fullness & organic rim ripple in montipora-polyps.ts (preserving blooms>500, extended=5*blooms, joined bevel seam=112*4).
2. Upgrade shadePlate in webgpu-coral-tissue.ts (preserving velvetBase and ivory constants for zero test conflict) from dry terracotta clay to wet velvety rust-orange/coral living tissue with glistening micro-polyp rosettes, concentric growth ridges, feathered pale-apricot/ivory growth rim, and warm under-shelf bounce.
3. Enrich Turbinaria scroll polyp cup size/tilt/clustering variation in scroll-polyps.ts (preserving cups>1000, stride=37, minGrowth>0.033, minDepth>0.0001).
4. Upgrade the scroll block in webgpu-terrace.ts from dry dark mud plates with regular dots to hydrated olive-amber living tissue with glossy fleshy butter-gold polyp crowns and a luminous creamy-gold calcified growing rim.
5. Verify typecheck, Vitest, build, 1440x900 + 402x874 WebGPU Max & WebGL fallback, inspect before/after crops, and open PR 3.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU-only Plating Corals (Montipora & Turbinaria Scroll) realism upgrade:
- montipora-polyps.ts: increased rosette polyp density and fuller fluted petal extension with stronger organic shelf rim undulation while keeping bevel seams joined.
- webgpu-coral-tissue.ts (shadePlate): dropped dry terracotta clay roughness (0.68..0.83) to wet hydrated living tissue sheen (0.12..0.48), added warm coral-peach micro-polyp highlights, concentric calcareous ridges, and a softer organically feathered pale-apricot/ivory growth margin.
- scroll-polyps.ts: clustered Turbinaria cups organically via spatial patch field and increased cup crown fullness and vertical polyp bloom variety.
- webgpu-terrace.ts (scroll branch): dropped dry cardboard roughness (0.79) to hydrated wet coral sheen (0.12..0.40), brightened dead mud-brown coenosarc into rich olive-bronze tissue, bloomed fleshy butter-gold polyp crowns, and added a luminous creamy-gold calcified growing rim.
- Verified: npm run typecheck, Vitest (reef-growth, webgpu-terrace, webgpu-secondary-coral-polish — 70/70 passed), node scripts/check-reef-asset-manifests.mjs, npm run build.
- Browser verification (http://127.0.0.1:5258): 1440x900 WebGPU Max Zen-mode capture (0 console errors), 402x874 WebGPU Max (0 console errors), 1440x900 WebGL fallback (0 console errors).
- Evidence committed under docs/asset-evidence/aq244-plating-corals/.
<!-- SECTION:NOTES:END -->
