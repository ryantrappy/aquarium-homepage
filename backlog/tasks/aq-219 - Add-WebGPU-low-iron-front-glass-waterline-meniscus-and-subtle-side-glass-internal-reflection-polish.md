---
id: AQ-219
title: >-
  Add WebGPU low-iron front-glass waterline meniscus and subtle side-glass
  internal reflection polish
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 06:39'
updated_date: '2026-12-29 14:09'
labels:
  - enhancement
  - webgpu
  - optics
dependencies: []
priority: medium
type: enhancement
ordinal: 56000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Refine the WebGPU glass-enclosure optics to strengthen real-display-tank presence (matching docs/more-realistic-reef-guide.png and real rimless starphire aquariums) with a razor-crisp concave front-glass waterline meniscus glint, subtle side-glass silicone-seam internal reflection depth, and clean habitat-aware tinting across both Reef Tank and Rio Negro Blackwater modes without adding any blurry border vignette or obstructing raycast fish picking.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Enhance WebGPU glass-enclosure and water-surface front meniscus shading with crisp concave surface-tension sheen and restrained low-iron side-pane reflection depth
- [x] #2 Respect habitat photoperiod and blackwater mode (silver-cyan meniscus in Reef daylight, warm honey-gold meniscus in Rio Negro Blackwater, dimmed cleanly in Sunset/Actinic)
- [x] #3 Keep WebGL compatibility fallback unchanged, freeze phase cleanly on Pause and reduced motion, and never intercept fish link picking or HUD overlays
- [x] #4 Verify live Before/After WebGPU Max at 1440x900 and 402x874 with 0 console errors and pass typecheck, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Research real-world low-iron rimless reef & ADA blackwater aquarium front-glass waterline meniscus and side-glass internal reflection photography. 2. Inspect glass-enclosure.ts, webgpu-water.ts, webgpu.ts, and aquarium.ts to design a crisp WebGPU-only physical meniscus refraction band and subtle side-glass edge reflection/refraction polish (habitat- & photoperiod-aware, strictly off in WebGL fallback, zero fish-click obstruction). 3. Implement with unit tests and verify live WebGPU Max Before/After at 1440x900 (Reef & Rio Negro) and 402x874, plus WebGL fallback unchanged (0 console errors).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added WebGPU-only low-iron Starphire glass meniscus & grazing-angle side-pane TIR reflection polish (src/rendering/scene/webgpu-glass-meniscus.ts, webgpu-glass-meniscus.test.ts, webgpu-water.ts) coupled cleanly to shared wave time (freezing on Pause & reduced motion), habitat preset (silver-cyan in Reef daylight, warm honey-gold in Rio Negro Blackwater), and photoperiod (dimmed cleanly in Actinic). Kept WebGL fallback shaders byte-identical and all glass enclosure meshes non-interactive for raycasting. Verified typecheck, WGSLNodeBuilder compilation + 29/29 tests, production build, and live WebGPU Max (Reef, Rio Negro, Actinic at 1440x900 & 402x874) + WebGL fallback (0 console errors).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Polished WebGPU low-iron front-glass waterline meniscus glint, bottom sand-glass bevel sheen, and grazing-angle side-pane Fresnel internal reflections with habitat & photoperiod tinting while leaving WebGL fallback untouched.
<!-- SECTION:FINAL_SUMMARY:END -->
