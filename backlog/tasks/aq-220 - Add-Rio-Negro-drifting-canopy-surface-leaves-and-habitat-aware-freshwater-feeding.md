---
id: AQ-220
title: >-
  Add Rio Negro drifting canopy surface leaves and habitat-aware freshwater
  feeding
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 06:39'
updated_date: '2026-12-29 14:19'
labels:
  - enhancement
  - habitat
  - webgpu
dependencies:
  - AQ-211
priority: medium
type: enhancement
ordinal: 57000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Make the Rio Negro Blackwater habitat feel dynamically connected to the overhanging Amazon forest canopy by adding sparse floating canopy leaves drifting gently across the underside of the waterline (casting subtle dappled light variation) and making the Feed control habitat-aware in Rio Negro mode (sinking crimson bloodworm morsels and golden surface flakes that attract Cardinal/Rummy-nose tetras, Hatchetfish, Discus, and Adolfo's corydoras).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add GPU-instanced floating canopy leaves drifting slowly along the Rio Negro waterline that freeze cleanly on Pause/reduced motion and dispose cleanly when switching back to Reef Tank
- [x] #2 Adapt WebGPU feeding visuals and food modes in Rio Negro habitat to drop freshwater surface flakes and sinking crimson bloodworms with natural species feeding attraction and gentle water-surface splash rings
- [x] #3 Keep Reef Tank feeding (pellets, algae wafers, plankton) and WebGL fallback completely unchanged
- [x] #4 Verify live Before/After WebGPU Max feeding & canopy leaf drift at 1440x900 and 402x874 with 0 console errors and pass typecheck, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect rio-negro-habitat.ts, feeding.ts, feeding-visuals.ts (or feeding visual builder), reef-food-physics.ts, FeedingControl.tsx, and aquarium.ts. 2. Add subtle GPU-instanced drifting Rio Negro surface canopy leaves floating along the waterline underside with laminar left-to-right drift, gentle bobbing coupled to wave time (freezing on Pause & reduced motion), and zero raycast interference. 3. Add habitat-aware freshwater feeding visuals & food preferences in Rio Negro mode (floating botanical flakes at surface attracting hatchetfish/pencilfish + sinking crimson bloodworms attracting discus/angelfish/tetras/eartheaters/corydoras, preserving marine Reef feeding unchanged in Reef mode). 4. Add unit tests, verify typecheck/Vitest/build, capture live WebGPU Max Before/After at 1440x900 & 402x874 (incl. active feeding!), and ship stacked PR #171.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Polished drifting surface canopy leaf scale/elevation/backlit warmth and crimson bloodworm silhouette/scatter after first live WebGPU Max inspection. Verified live WebGPU Max at 1440x900 and 402x874 (drifting canopy leaves, open blackwater food menu, active crimson bloodworm + golden flake feeding with splash ripples, Pause freeze, Reef Tank feeding regression, and WebGL fallback) with 0 console errors. Passed npm run typecheck, 8/8 Vitest files (37/37 tests), and npm run build. Evidence saved in docs/asset-evidence/aq220/.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added GPU-instanced drifting Rio Negro surface canopy leaves along the sunlit waterline underside (freezing on Pause/reduced motion, zero raycast interference, clean disposal on habitat switch) and habitat-aware WebGPU freshwater feeding (Blackwater mix / Surface flakes / Botanical wafers / Micro-daphnia with sinking S-curved crimson bloodworms, golden canopy flakes, splash ripples, and Rio Negro species feeding preferences) while keeping Reef Tank feeding and WebGL fallback unchanged. Verified via typecheck, 37 Vitest tests, production build, and live WebGPU Max QA at 1440x900 and 402x874 (0 console errors).
<!-- SECTION:FINAL_SUMMARY:END -->
