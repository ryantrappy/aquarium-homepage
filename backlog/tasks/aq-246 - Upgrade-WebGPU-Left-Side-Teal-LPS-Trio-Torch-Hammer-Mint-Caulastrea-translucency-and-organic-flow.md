---
id: AQ-246
title: >-
  Upgrade WebGPU Left-Side Teal LPS Trio (Torch, Hammer, Mint Caulastrea)
  translucency and organic flow
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 16:28'
updated_date: '2027-01-02 16:56'
labels:
  - webgpu
  - coral
  - photorealism
dependencies: []
priority: high
type: enhancement
ordinal: 96000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Address Round-4 blind photorealism audit findings on the left-side teal LPS trio: give Torch tentacles cohesive current-swept sinuous drape and glowing translucent gel tips, give Hammer crescents wet gelatinous aqua-jade translucency instead of matte Play-Doh loops, and give Mint Caulastrea heads irregular plump hydrated mint-jelly lobes with luminous translucent mouths on WebGPU.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 WebGPU Torch coral tentacles stream cohesively with organic S-curve flow, wet translucent olive-emerald stalks, and luminous backlit aqua-mint tips.
- [x] #2 WebGPU Hammer crescents display glistening wet mucus sheen, semi-transparent aqua-jade fleshy translucency, and varied organic lobe curvature instead of opaque matte loops.
- [x] #3 WebGPU Mint Caulastrea heads display irregular plump wet mint-jelly lobes, softened fleshy septa, and glowing translucent chartreuse-mint oral centers instead of dry molded silicone rings.
- [x] #4 All automated tentacle, hammer, candy-cane, and terrace tests plus npm run typecheck and npm run build pass with zero console errors in 1440x900 and 402x874 WebGPU Max and 1440x900 WebGL fallback.
- [x] #5 Pixel-registered before/after WebGPU Max Zen-mode comparison images are committed and embedded in the PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add cohesive current-swept S-curve drape and organic tentacle length/flow variation to the Torch branch of reef-tentacles.ts (torch=true only, zero conflict with AQ-242 bubble edits!).
2. Refine Hammer WebGPU anchor crescent variation and fleshy taper in hammer-coral.ts (preserving exact ring count, sides=18, widths>1.15, and alpha/color contracts).
3. Enrich Mint Caulastrea polyp puffiness and asymmetric lip fullness in candy-cane.ts while leaving all supporting skeleton vertices (color.y<0.05) untouched.
4. Upgrade shadeEuphyllia in webgpu-coral-tissue.ts (both torch and hammer) with wet liquid mucus gloss (0.07..0.22), luminous translucent aqua-jade/golden-emerald backlit gel transmission, and softer translucent thin-wall edges; upgrade the cane block in webgpu-terrace.ts with glossy wet mint-jelly sheen (0.10..0.26), softened fleshy septa, and glowing translucent chartreuse-mint oral centers.
5. Verify typecheck, Vitest, build, 1440x900 + 402x874 WebGPU Max & WebGL fallback, inspect before/after crop, and open PR 5.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU-only Left-Side Teal LPS Trio (Torch, Hammer, Mint Caulastrea) realism upgrade:
- reef-tentacles.ts (torch branch only): added cohesive tank-current flow sweep and organic sinuous S-curve tentacle drape instead of stiff radial spikes.
- hammer-coral.ts (WebGPU branch): enriched organic anchor crescent flare, subtle current lean, and asymmetric lobe fullness while preserving exact ring/triangle/alpha contracts.
- candy-cane.ts: added irregular fleshy cushion puffiness and asymmetric lobe tilt while keeping all supporting skeleton branches (color.y<0.05) stationary.
- webgpu-coral-tissue.ts (shadeEuphyllia): lowered roughness to wet gelatinous mucus sheen (0.055..0.34), deepened translucent emerald-amber hammer body & semi-transparent thin-wall opacity separation, and boosted glowing translucent backlit torch & hammer tip transmission.
- webgpu-terrace.ts (cane branch): dropped roughness to glossy hydrated mint-jelly sheen (0.07..0.56), softened harsh septa relief, and brightened recessed oral centers into luminous translucent chartreuse-mint mouths.
- Verified: npm run typecheck, Vitest (reef-growth, webgpu-terrace, webgpu-secondary-coral-polish — 70/70 passed), node scripts/check-reef-asset-manifests.mjs, npm run build.
- Browser verification (http://127.0.0.1:5261): 1440x900 WebGPU Max Zen-mode capture (0 console errors), 402x874 WebGPU Max (0 console errors), 1440x900 WebGL fallback (0 console errors).
- Evidence committed under docs/asset-evidence/aq246-teal-lps-trio/.
<!-- SECTION:NOTES:END -->
