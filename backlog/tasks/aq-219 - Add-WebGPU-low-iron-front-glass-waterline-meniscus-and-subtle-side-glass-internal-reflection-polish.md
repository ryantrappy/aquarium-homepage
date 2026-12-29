---
id: AQ-219
title: >-
  Add WebGPU low-iron front-glass waterline meniscus and subtle side-glass
  internal reflection polish
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-29 06:39'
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
- [ ] #1 Enhance WebGPU glass-enclosure and water-surface front meniscus shading with crisp concave surface-tension sheen and restrained low-iron side-pane reflection depth
- [ ] #2 Respect habitat photoperiod and blackwater mode (silver-cyan meniscus in Reef daylight, warm honey-gold meniscus in Rio Negro Blackwater, dimmed cleanly in Sunset/Actinic)
- [ ] #3 Keep WebGL compatibility fallback unchanged, freeze phase cleanly on Pause and reduced motion, and never intercept fish link picking or HUD overlays
- [ ] #4 Verify live Before/After WebGPU Max at 1440x900 and 402x874 with 0 console errors and pass typecheck, Vitest, and build
<!-- AC:END -->
