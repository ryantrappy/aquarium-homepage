---
id: AQ-115
title: >-
  Replace opaque floating 3D pectoral flaps and double-baked flank fins on
  sculpted splat-fish
status: Done
assignee:
  - '@root'
created_date: '2026-12-09 04:43'
updated_date: '2026-12-09 05:20'
labels:
  - neon_investigations
  - modeling
dependencies: []
priority: high
type: enhancement
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Studio audit renders (`aq91-*-profile.png`) show that even after tucking the pectoral paddles closer in `fish_head_sculpt_common.py`, the 12 sculpted splat-fish still mount an opaque solid 3D pectoral fin mesh directly over a second flat painted pectoral fin baked into the flank BaseColor texture (most noticeable on `firefish`, `yellow-watchman-goby`, and `copperband-butterflyfish`, where an opaque flap casts a shadow over the painted fin underneath).

### Investigation & Fix Plan
1. Inpaint/clean the baked 2D pectoral fin footprint out of each species flank BaseColor texture using surrounding scale/body color.
2. Separate `pectoral_L` / `pectoral_R` into a dedicated `fin`-role sub-primitive/material with soft alpha-feathered translucent membranes and crisp radial fin rays so `classifyFishMaterialPartRole` applies the backlit translucent `fin` optical profile.
3. Verify clean sorting/depth behavior in Three.js with zero alpha-fringe halos and zero regressions on `splat-fish-contract.test.ts` and `budgets.test.ts`.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 No splat-fish displays a double-rendered pectoral fin or opaque cardboard-like pectoral flap over its flank
- [x] #2 Articulated pectoral fins use translucent rayed fin shading and pass splat-fish-contract.test.ts, chromis-contour.test.ts, and budgets.test.ts
- [x] #3 Verified in Blender studio renders and live 1440x900 browser captures across firefish, yellow-watchman-goby, copperband-butterflyfish, mandarin-dragonet, royal-gramma, and flame-angelfish
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect pectoral UV footprints & material pipeline across the 12 sculpted splat-fish. 2. Add automatic flank pectoral inpainting + clean translucent rayed fin sub-primitive/material support in fish_head_sculpt_common.py, scripts/build-splat-fish-glbs.mjs, and splat-fish-contract.test.ts (preserving 3-image budget and classifying pectoral material as role='fin' for fish-flex-material.ts). 3. Rebuild all 12 sculpted splat-fish overrides and sync via build-splat-fish-glbs.mjs. 4. Visually inspect Cycles studio renders and live 1440x900 browser capture across firefish, yellow-watchman-goby, copperband-butterflyfish, mandarin-dragonet, royal-gramma, and flame-angelfish. 5. Run typecheck, splat-fish-contract, chromis-contour, fish-scale, budgets, and build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Upgraded all 12 sculpted splat-fish (11 fish_head_sculpt_common.py species + blue-green-chromis via fish_from_reference_common.py) to inpaint baked 2D pectoral footprints out of flank BaseColor & normal maps, remap pectoral fin UVs into a guaranteed-empty 16%x16% corner patch containing species-matched translucent radial-rayed hyaline fin RGBA/Normal/ORM maps, and export dual primitives (opaque body + alphaMode='BLEND' <id>_pectoral_fin_Mat) sharing the existing 3 packed textures. Updated fish-flex-material.ts so translucent fin sub-primitives keep depthWrite=false and castShadow=false (zero opaque flap shadow onto flanks), and updated build-splat-fish-glbs.mjs + splat-fish-contract.test.ts for multi-primitive support. Verified via Cycles studio renders (firefish, yellow-watchman-goby, copperband-butterflyfish, mandarin-dragonet, royal-gramma, flame-angelfish), 41/41 Vitest tests (splat-fish-contract, chromis-contour, fish-scale, budgets, fish-flex-material), npm run typecheck, npm run build, and live 1440x900 browser capture (step_203.png, step_205.png, final_step_207.png) with 0 console/network errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Eliminated opaque floating 3D pectoral flaps and double-baked flank fins across all 12 sculpted splat-fish by inpainting flank pectoral footprints, painting species-authentic translucent radial-rayed hyaline fin patches into empty atlas corners (zero extra texture images), exporting dual-primitive GLBs (opaque body + BLEND fin material classified as role='fin' in fish-flex-material.ts with castShadow=false and depthWrite=false), and syncing all packed .blend, overrides, runtime .glb, inspection JSONs, and manifest.json.
<!-- SECTION:FINAL_SUMMARY:END -->
