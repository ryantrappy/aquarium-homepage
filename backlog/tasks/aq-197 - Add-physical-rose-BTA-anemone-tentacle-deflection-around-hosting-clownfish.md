---
id: AQ-197
title: Add physical rose BTA anemone tentacle deflection around hosting clownfish
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:06'
labels:
  - webgpu
  - corals
  - shaders
  - behavior
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: enhancement
ordinal: 36000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Ocellaris clownfish already hosts inside the rose bubble-tip anemone, but nearby tentacles currently ignore the fish's body. Feeding the hosting clownfish's live position into the WebGPU anemone shader allows tentacles to bend and part physically around the snuggling fish.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Pass active hosting clownfish world position and radius into WebGPU anemone tentacle deformation so adjacent tentacles smoothly deflect around the fish body without tearing or self-inverting
- [ ] #2 Preserve resting current sway when no clownfish is hosting, freeze cleanly during Pause, and keep WebGL fallback unchanged
- [ ] #3 Verify visually in Follow-Cam close-up and tank overview on WebGPU Max at 1440x900 and 402x874 with zero console errors
- [ ] #4 Add unit tests for deflection inputs/bounds and pass npm run typecheck, Vitest, and npm run build
<!-- AC:END -->
