---
id: AQ-199
title: >-
  Couple WebGPU water-surface ripples and floor caustics to food pellet splashes
  and powerhead agitation
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:06'
labels:
  - webgpu
  - water
  - caustics
  - feeding
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: enhancement
ordinal: 38000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Dropping fish food and running a rear reef powerhead visibly disturb the waterline in a real tank. Injecting localized concentric surface ripple impulses on pellet entry and subtle high-frequency chop downstream of the AQ-172 powerhead makes the water surface and projected caustics feel physically connected to events in the tank.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Inject localized decaying concentric wave impulses into the WebGPU water surface shader wherever dropped food pellets hit the waterline
- [ ] #2 Modulate surface chop intensity and floor caustic shimmer rate smoothly with the AQ-172 powerhead network-flow drive while staying calm at idle
- [ ] #3 Freeze ripple evolution during Pause, dampen cleanly under reduced motion, and leave WebGL fallback unchanged
- [ ] #4 Verify visually during Feed (F) and powerhead flow on WebGPU Max at 1440x900 and 402x874, plus unit tests, typecheck, and build
<!-- AC:END -->
