---
id: AQ-200
title: Add optional reef Weather Mode passing-cloud dimming in Auto photoperiod
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:07'
labels:
  - webgpu
  - lighting
  - photoperiod
dependencies: []
documentation:
  - docs/rendering.md
priority: low
type: feature
ordinal: 39000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
High-end reef LED fixtures include an optional weather mode that gently sweeps soft cloud shadows across the tank during daytime. Adding an opt-in, subtle passing-cloud modulation inside Auto photoperiod enriches long ambient viewing sessions without startling or distracting the user.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Add an opt-in Weather Mode (passing clouds) setting stored locally and active during daytime Auto photoperiod on WebGPU
- [ ] #2 Modulate overhead LED light shafts, direct key-light intensity, and caustic brightness smoothly across slow passing cloud envelopes without strobing or harsh dark drops
- [ ] #3 Freeze cloud progression during Pause, disable motion under reduced motion, and keep Daylight/Sunset/Actinic Night manual presets unaffected
- [ ] #4 Add unit tests for cloud envelope determinism and verify live in WebGPU Max at 1440x900 and 402x874
<!-- AC:END -->
