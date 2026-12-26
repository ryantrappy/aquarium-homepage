---
id: AQ-167
title: Anchor WebGPU pectoral rays and membrane shading to the swimming fish
status: Done
assignee:
  - '@root'
created_date: '2026-12-26 14:39'
updated_date: '2026-12-26 19:35'
labels:
  - modeling
  - webgpu
  - animation
dependencies: []
priority: high
type: bug
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The loaded fish have different proportions. Approximate shader origins offset the fan on the butterflyfish, grouper, anthias and other swimmers. Several fins barely reach the start of the trailing fade. Correct the integration of the supplied meshes without changing their source artwork.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 For every shipped fish with separate pectoral membranes, both ray origins match the corresponding authored shoulder joints and the shader reaches the actual outer edge.
- [x] #2 Matched WebGPU close-ups show rays rooted in the shoulder through the stroke and preserve the pigment and translucency of the different species.
- [x] #3 Exercise the loaded models in regression tests, verify both project sizes and preserve the WebGL fallback.
- [x] #4 During a full stroke and steering in both directions, the free edges of both fins on the ten affected swimmers stay outside the body.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Measure both pectoral bind joints and the indexed fin membrane span on the actual 15 two-part swimming assets. Reproduce the existing offset and premature/missing fade with a GLB regression test.
2. Correct the WebGPU fan origins, extent and treatment of the outer edge. Review matched stroke poses, including the grouper and butterflyfish.
3. Check the production tank, Pause, links and WebGL at the project sizes. Preserve all supplied source models.

4. Constrain the inward sweep of the ten legacy rigs on WebGPU. Test both sides of the animated fish over a full cycle and turns while preserving each authored cadence.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The measured butterflyfish fin spans 0.176 bind units. Its old root was displaced 0.083 and its fade assumed a span of 0.26. On the grouper the corresponding root displacement was 0.092. Two older monolithic meshes have no separate translucent fin material.

Sampling the indexed membrane against the posed body also exposed inward strokes on ten older rigs. The flame angelfish can lose its entire visible fan. Correct the loaded animation without editing the original GLBs, the custom gaits or the WebGL clips.

On the uncorrected models 25 new cases failed. All 29 fin tests now pass. Checked each indexed bind-space membrane and both joints on 15 GLBs. For the ten recentered strokes the real clip player ran 48 phases at each of three steering inputs with both fin edges beyond the shoulder-region half-width. Compared WebGPU close-ups of all 15 swimmers and matched views at the same pose. See docs/asset-evidence/aq167/webgpu-pectoral-strokes.jpg. All 1,460 tests across 135 files, build, typecheck, 22 script syntax checks, runtime clip verification and 32 manifest entries passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-26 19:35
---
Root review. The adjustment runs once per loaded WebGPU model, leaving the custom gaits, other bone tracks, source assets and WebGL path intact. Checked the 22-inhabitant Max demo in Chrome WebGPU and WebGL at 1440×900 and 402×874. Pause held the fish projections, Resume moved them, Enter opened the correct intercepted destination and Reset view worked. All four runs loaded 47 GLBs with no errors.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Aligned 15 WebGPU pectoral ray origins and spans with the supplied models. Recentered ten inward strokes while retaining lift, timing and feathering. Added geometry, steering and playback regressions and matched visual evidence.
<!-- SECTION:FINAL_SUMMARY:END -->
