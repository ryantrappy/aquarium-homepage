---
id: AQ-190
title: Keep the public aquarium within its first-paint fish download budget
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 13:49'
updated_date: '2026-12-27 20:55'
labels:
  - performance
  - rendering
  - reliability
dependencies: []
documentation:
  - docs/photorealism-budgets.md
priority: high
type: bug
ordinal: 30000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measuring the actual public service order in AQ-189 uncovered a WebGL overrun. The first three demo fish request 3,849,956 bytes before first paint against a Standard limit of 3,670,016. The previous budget fixture covers the five example services in a different order. Count the actual files for the active renderer and defer excess work to the existing queue.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep the first three distinct configured fish when their GLBs fit the selected quality budget. Stop before the first over-budget model, maintain service order and load deferred species once after the tank is ready.
- [x] #2 Use actual runtime asset sizes on WebGPU and WebGL, including the compatibility overrides. Cover the real public demo alongside the historical example services without increasing any cap or changing the artwork.
- [x] #3 Verify first paint and lazy model recovery in a production view with a delayed over-budget download. Check links, pause and resume, typecheck, build and tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Share the renderer model registry between startup and verification and derive lengths from the selected local GLBs at build time. Keep size metadata small and avoid client-side network probes.
2. Select an ordered prefix within the existing byte and count caps. Feed anything else to the existing queue, preserving preview and failure behavior.
3. Measure real demo and example-service assets, test the count and byte boundaries, and block the third WebGL model in isolated browsers to check first paint and recovery.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root measured 2,045,800 B for the WebGPU public first three, and 3,849,956 B before versus 2,216,540 B after for WebGL Standard/Medium. Checked every ordered triple against actual files on both backends, plus both service fixtures on every tier. Held the blue tang GLB on loopback in production Chrome. The tank became usable with a linked YouTube preview on Standard WebGL at 1440×900 and 402×874, and Medium WebGL at 1440×900. Releasing the single request swapped in the model. WebGPU Standard and WebGL Max kept all three blocking as expected.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 20:55
---
Root review. Reviewed the shared registry and exact WebGL swim axes against main. The 23-inhabitant production view loaded 48 GLBs at both sizes on each renderer. Keyboard activation, inspection, reset and Pause/Resume worked with zero console errors, warnings or failed requests. All 17 measured swimmer envelopes matched AQ-189. Verified 32 manifest files, 23 clips and 147 production GLBs, with no study model bundled. All 1,702 tests, typecheck and build passed.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The build measures the active fish models for each backend and limits first paint to an ordered prefix of up to three within the existing quality budget. Excess species keep a working link while loading once in the background. Standard and Medium WebGL now wait for 1,633,416 fewer bytes on the public demo. No appearance changes or deployment.
<!-- SECTION:FINAL_SUMMARY:END -->
