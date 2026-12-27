---
id: AQ-211
title: Implement switchable Rio Negro blackwater freshwater aquarium habitat preset
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:10'
labels:
  - feature
  - habitat
  - webgpu
  - modeling
dependencies:
  - AQ-210
documentation:
  - docs/requirements.md
priority: low
type: feature
ordinal: 49000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Once the Rio Negro blackwater roster and habitat plan (AQ-210) is completed, implement a selectable freshwater tank preset in Settings alongside the default Reef Tank so users can switch between a photorealistic coral reef and a tannin-amber Rio Negro flooded-forest biotope.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Add a habitat preset selector in Settings (Reef Tank default, Rio Negro Blackwater) saved cleanly without losing or corrupting existing service links
- [ ] #2 Build the $0 original Rio Negro freshwater WebGPU scene with tannin-stained optical attenuation, submerged driftwood roots, leaf litter, fine sand, matching lighting, and initial planned native freshwater species
- [ ] #3 Keep Reef Tank appearance, performance, and WebGL fallback completely unaffected when Reef mode is active
- [ ] #4 Verify switching between presets disposes GPU resources cleanly with zero console errors at 1440x900 and 402x874, and pass typecheck, Vitest, and build
<!-- AC:END -->
