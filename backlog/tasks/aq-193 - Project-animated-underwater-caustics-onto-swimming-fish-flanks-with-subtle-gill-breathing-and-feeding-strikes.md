---
id: AQ-193
title: >-
  Project animated underwater caustics onto swimming fish flanks with subtle
  gill breathing and feeding strikes
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:04'
labels:
  - webgpu
  - shaders
  - fish
  - photorealism
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: enhancement
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Real reef aquarium photographs show delicate moving water-surface caustic ripples dancing across upper fish flanks as fish pass beneath LED shafts, alongside gentle operculum breathing and mouth strikes when eating. Adding these micro-realism cues on WebGPU elevates close-up and Follow-Cam realism significantly.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Project subtle depth-attenuated, photoperiod-aware animated caustic ripples onto upper fish flanks on WebGPU without washing out species markings or affecting WebGL fallback
- [ ] #2 Add subtle continuous operculum/gill breathing modulation and brief mouth-opening strike cues when fish intercept food pellets, freezing cleanly during Pause and reduced motion
- [ ] #3 Verify visually in live WebGPU Max (overview and Follow-Cam close-up) at 1440x900 and 402x874 against real reef photography with zero console errors
- [ ] #4 Add unit coverage and pass npm run typecheck, Vitest, and npm run build
<!-- AC:END -->
