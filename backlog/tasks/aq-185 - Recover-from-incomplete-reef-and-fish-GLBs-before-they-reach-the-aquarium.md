---
id: AQ-185
title: Recover from incomplete reef and fish GLBs before they reach the aquarium
status: Done
assignee:
  - '@root'
created_date: '2026-12-26 19:49'
updated_date: '2026-12-27 00:56'
labels:
  - rendering
  - modeling
  - reliability
dependencies: []
priority: high
type: bug
ordinal: 26000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The GLTF loader can resolve successfully with missing texture maps, and positions outside the exported bounds can deform the reef and break collision navigation. A cold-start capture showed two texture errors with geometry across the camera. Controlled local fixtures proved that the current success path accepts both failure types. The exact original cause remains unknown.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Reject missing declared surface maps and malformed position data before caching or rendering a GLB. Dispose rejected geometry, materials and decoded images. Valid untextured and compressed models must still work.
- [x] #2 Recover incomplete higher quality reef artwork using its shipped Standard counterpart. Retain service access and the existing fallback art when a fish cannot load.
- [x] #3 Cover validation and failure isolation in automated tests. Exercise real GLB loads, forced decode and geometry failures, and both agreed viewports, including the WebGL fallback.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Check loaded material bindings against glTF metadata and validate positions against the local primitive bounds, with allowance for quantization. Reuse the normal disposal path on failure.
2. Exercise the high-quality to Standard fallback and fish thumbnail fallback with injected local failures. Distinguish an optional upgrade from a missing base asset.
3. Review standard, Max and compatibility loads for false positives and run the full verification suite.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Real GLTFLoader parse tests remove each of five yellow tang material maps and exercise finite positions, accessor bounds, invalid indices, quantization tolerance and untextured meshes. Controller tests verify rejected geometry, material and texture disposal before a Standard retry. Production Chrome injected a missing pair of Max rock maps, a misplaced vertex, a transient Standard decode failure and missing yellow tang color. Standard rock replaced failed upgrades in WebGPU and WebGL. The tang thumbnail opened the intercepted Google link at both sizes. All 1,489 tests, typecheck, 22 script checks and build passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 00:56
---
Root review. Reviewed validation before caching, the bounded retry, disposal and the thumbnail link. With all 22 inhabitants, Standard, Medium and Max WebGPU and Max WebGL each loaded 47 GLBs at both 1440×900 and 402×874 with no warnings or errors. Verified Pause, native service activation, inspection, Reset view and Resume. The exact cause of the initial cold-start artifact was not reproduced.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Reject incomplete textures and invalid positions or indices before the scene can cache a model. Release rejected resources and use the Standard reef or the linked fish preview. Retry a transient Standard decode once. No model or texture files changed.
<!-- SECTION:FINAL_SUMMARY:END -->
