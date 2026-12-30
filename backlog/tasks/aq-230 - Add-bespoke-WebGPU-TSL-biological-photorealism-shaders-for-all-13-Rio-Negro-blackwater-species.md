---
id: AQ-230
title: >-
  Add bespoke WebGPU TSL biological photorealism shaders for all 13 Rio Negro
  blackwater species
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 01:14'
updated_date: '2026-12-30 01:23'
labels:
  - rio-negro
  - webgpu
  - realism
dependencies: []
priority: high
ordinal: 62000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
All 20 marine Reef species receive bespoke WebGPU TSL biological realism polish (glossy wet cornea catchlights, structural guanine scale iridescence, dorsal counter-shading, fin rim translucency, and warm subsurface bounce), whereas 0 of 13 Rio Negro blackwater species are registered in POLISHED_FISH_SPECIES. Adding calibrated blackwater TSL shaders for all 13 Rio Negro species in a dedicated rio-negro-species-polish.ts module brings electric-turquoise cardinal tetra structural iridescence, ruby rummy-nose snouts, turquoise-striated Heckel discus & fiery crimson irises, mirror-silver wild angelfish flanks & veil-fin rim glow, warm quartz-sand belly bounce, and crisp wet cornea catchlights under amber tea-stained blackwater lighting.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Create dedicated src/rendering/scene/rio-negro-species-polish.ts with calibrated blackwater WebGPU TSL biological shaders for all 13 Rio Negro species preserving mapped ORM cornea gloss and dark velvety bar contrast without artificial neon clipping
- [x] #2 Register all 13 Rio Negro species in POLISHED_FISH_SPECIES inside webgpu-species-polish.ts and route applyWebGPUSpeciesPolish cleanly without altering any Reef species or WebGL fallback
- [x] #3 Add unit tests in rio-negro-species-polish.test.ts and update webgpu-species-polish.test.ts verifying tagging, registration, roughness preservation, and TSL shader graph evaluation across all 13 species (body, fin, and eye modes)
- [x] #4 Verify live WebGPU Max Before/After at 1440x900 (overview + tight Follow close-ups of Heckel discus, Rio Negro wild angelfish, and cardinal/rummy-nose schools) and 402x874 mobile + Reef Tank regression with 0 console errors and full CI verification
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect how webgpu-surfaces.ts invokes applyWebGPUSpeciesPolish and how Rio Negro fish GLB ORM/albedo textures look under blackwater lighting. 2. Author src/rendering/scene/rio-negro-species-polish.ts implementing bespoke TSL biological shaders for all 13 Rio Negro species (structural guanine iridescence, warm blackwater crimson preservation, mirror-silver caustic flanks, quartz-sand belly bounce, translucent fin-rim glow, and glossy cornea catchlights). 3. Wire into webgpu-species-polish.ts and add thorough tests in rio-negro-species-polish.test.ts. 4. Build, run live WebGPU Max visual QA at 1440x900 (overview + Follow close-ups) & 402x874, iterate if any species looks oversaturated or flat compared to real Rio Negro photos, pass full CI, commit, push, and open PR 1 of 3.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added bespoke WebGPU TSL biological photorealism shaders, exact GLB-measured pectoral fin optics profiles, warm blackwater hyaline tea transmittance, warm quartz-sand belly bounce, warm amber canopy grazing rims, and calibrated studio scale relief for all 13 Rio Negro species in src/rendering/scene/rio-negro-species-polish.ts, wired cleanly into webgpu-species-polish.ts, webgpu-fish-fins.ts, and webgpu-fish-shading.ts without modifying any Reef species or WebGL fallback. Added 16 unit tests in rio-negro-species-polish.test.ts verifying all 13 GLB shoulder bone alignments, mapped cornea roughness preservation, and TSL shader node generation. Verified live WebGPU Max Before/After at 1440x900 (overview + Heckel discus/rummy-nose close-up + Wild angelfish/cardinal tetra close-up), 402x874 mobile, and Reef Tank with 0 console errors plus full 5-step CI pipeline (193/193 Vitest files).
<!-- SECTION:FINAL_SUMMARY:END -->
