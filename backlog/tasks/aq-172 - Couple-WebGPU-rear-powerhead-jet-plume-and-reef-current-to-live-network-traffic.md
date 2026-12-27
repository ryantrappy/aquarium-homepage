---
id: AQ-172
title: >-
  Couple WebGPU rear powerhead jet plume and reef current to live network
  traffic
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:33'
labels:
  - webgpu
  - telemetry
  - simulation
dependencies: []
documentation:
  - docs/network-traffic-source.md
  - docs/rendering.md
priority: medium
type: enhancement
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`AQ-165` mounted a 3D rear-glass reef powerhead with a spinning impeller and inset network rate readout, yet the surrounding water column, coral tentacles, drifting motes, and food flakes do not visibly react to its leftward jet. Coupling a subtle discharge plume and shared flow intensity to the powerhead makes network activity feel physically integrated into the living reef.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Emit a restrained WebGPU discharge plume of fine micro-bubbles and flow-accelerated motes leftward from the rear powerhead outlet collar when the powerhead is visible and active.
- [x] #2 Modulate shared WebGPU coral tentacle sway, drifting food flake advection, and local particle drift smoothly (within safe amplitude clamps so corals never distort or clip) from live network throughput when private telemetry is fresh, falling back to a calm baseline when stale, unavailable, or in demo mode.
- [x] #3 Respect Pause, `prefers-reduced-motion`, hidden tabs, and the `Hidden` powerhead setting cleanly, and keep all private telemetry gated from unauthenticated sessions.
- [x] #4 Add unit tests for flow-clamping and degraded states, leave WebGL unchanged, and verify visually on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented WebGPU rear powerhead conical micro-bubble & flow-mote jet plume coupled to live network traffic via a shared exponentially-damped ReefFlowController (clamped [1.0, 1.65]). Gently couples WebGPU coral sway amplitude/tempo/leftward lean (staying strictly below reefFreshSwayMarginM), water-column mote drift, and falling food flake/pellet advection while hiding cleanly on Hidden/demo/stale/unavailable/0 B/s/prefers-reduced-motion, freezing bit-for-bit on Pause, and keeping WebGL unchanged. Visually refined micro-bubble scale and Fresnel specular contrast during live WebGPU Max review at 1440x900 and 402x874. Verified with typecheck, full Vitest suite (136/136 files, 1,488/1,488 tests + post-refinement 16/16 targeted), and production build.
<!-- SECTION:FINAL_SUMMARY:END -->
