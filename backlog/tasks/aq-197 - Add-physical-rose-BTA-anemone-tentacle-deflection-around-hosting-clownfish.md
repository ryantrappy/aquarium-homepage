---
id: AQ-197
title: Add physical rose BTA anemone tentacle deflection around hosting clownfish
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:06'
updated_date: '2026-12-29 00:28'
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
- [x] #1 Pass active hosting clownfish world position and radius into WebGPU anemone tentacle deformation so adjacent tentacles smoothly deflect around the fish body without tearing or self-inverting
- [x] #2 Preserve resting current sway when no clownfish is hosting, freeze cleanly during Pause, and keep WebGL fallback unchanged
- [x] #3 Verify visually in Follow-Cam close-up and tank overview on WebGPU Max at 1440x900 and 402x874 with zero console errors
- [x] #4 Add unit tests for deflection inputs/bounds and pass npm run typecheck, Vitest, and npm run build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Extract pure TS anemone-deflection.ts 3-slot capsule controller & WGSL parity evaluator (zero three/webgpu import in main chunk). 2. Attach per-strand strandCenter attribute to bubble-tip anemone tentacles in reef-tentacles.ts and measure world crown zones in anemone-host.ts. 3. Wrap WebGPU rose BTA positionNode in webgpu-surfaces.ts with applyWebGPUAnemoneDeflection and expose setAnemoneDeflection on webgpu.ts. 4. Feed live hosting Ocellaris clownfish world positions & capsule axes from aquarium.ts (zero per-frame allocations, Pause freeze, reduced-motion damping). 5. Add unit tests, verify typecheck/tests/build, and capture live Before/After WebGPU Max Follow-Cam & overview screenshots at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented 3-slot capsule tentacle deflection on WebGPU (anemone-deflection.ts, webgpu-anemone.ts, reef-tentacles.ts strandCenter, anemone-host.ts mountedAnemoneCrownZones, webgpu-surfaces.ts, webgpu.ts, aquarium.ts). Fixed two WGSL reserved keyword collisions (active -> slotWeight, meta -> strandParams) caught during live WebGPU validation. Verified typecheck, webgpu-anemone-deflection.test.ts (7/7), anemone-host.test.ts (9/9), reef-growth.test.ts (35/35), aquarium-lifecycle.test.ts, production build, and live Chrome WebGPU Max 1440x900 (overview + Follow-Cam macro close-up + Pause), mobile 402x874, and WebGL fallback with 0 console errors. Evidence saved in docs/asset-evidence/aq197/.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added physical WebGPU rose BTA anemone tentacle deflection around up to 3 hosting Ocellaris clownfish capsules with per-strand strandCenter cohesion, non-inversion bounds, smooth entry/exit ramping, Pause freeze, reduced-motion damping, and untouched WebGL fallback; verified via unit tests, build, and live Before/After WebGPU Max captures at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
