---
id: AQ-198
title: Add diurnal Actinic Night and feeding-response coral polyp behaviors on WebGPU
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:06'
labels:
  - webgpu
  - corals
  - shaders
  - lighting
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: feature
ordinal: 37000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Live reef corals noticeably respond to both lighting cycles and food in the water column. Coupling WebGPU coral shaders to AQ-171 Photoperiod and Feed (F) adds biological responsiveness across LPS colonies and zoanthids without altering resting daylight silhouettes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Under Actinic Night photoperiod on WebGPU, subtly boost LPS/zoanthid fluorescence accents, partially close zoanthid skirts, and extend delicate translucent LPS feeding/sweeper cues
- [ ] #2 During active Feeding (F), trigger a gentle, temporary coral puff/extension and current-sway response when drifting food passes near LPS colonies
- [ ] #3 Preserve Daylight appearance parity, freeze cleanly on Pause/reduced motion, and leave WebGL fallback unchanged
- [ ] #4 Verify visually across Daylight, Actinic Night, and Feeding in WebGPU Max at 1440x900 and 402x874, plus unit tests, typecheck, and build
<!-- AC:END -->
