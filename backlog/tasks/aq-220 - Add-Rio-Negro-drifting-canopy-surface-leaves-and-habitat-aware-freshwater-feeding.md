---
id: AQ-220
title: >-
  Add Rio Negro drifting canopy surface leaves and habitat-aware freshwater
  feeding
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-29 06:39'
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
- [ ] #1 Add GPU-instanced floating canopy leaves drifting slowly along the Rio Negro waterline that freeze cleanly on Pause/reduced motion and dispose cleanly when switching back to Reef Tank
- [ ] #2 Adapt WebGPU feeding visuals and food modes in Rio Negro habitat to drop freshwater surface flakes and sinking crimson bloodworms with natural species feeding attraction and gentle water-surface splash rings
- [ ] #3 Keep Reef Tank feeding (pellets, algae wafers, plankton) and WebGL fallback completely unchanged
- [ ] #4 Verify live Before/After WebGPU Max feeding & canopy leaf drift at 1440x900 and 402x874 with 0 console errors and pass typecheck, Vitest, and build
<!-- AC:END -->
