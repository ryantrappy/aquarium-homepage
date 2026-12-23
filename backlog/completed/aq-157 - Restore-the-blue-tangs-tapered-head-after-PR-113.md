---
id: AQ-157
title: Restore the blue tang's tapered head after PR 113
status: Done
assignee:
  - '@root'
created_date: '2026-12-23 01:52'
updated_date: '2026-12-23 18:05'
labels:
  - modeling
  - photorealism
dependencies: []
references:
  - 'https://github.com/ryantrappy/aquarium-homepage/pull/113'
  - src/rendering/modeling/build_fish_blue_tang.py
  - 'https://github.com/ryantrappy/aquarium-homepage/pull/118'
  - docs/asset-evidence/aq70-9/blue-tang-profile-comparison.jpg
priority: high
type: bug
ordinal: 211000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user reported the regal blue tang head became too round. Recover the earlier sloping forehead and small projecting mouth on the current WebGPU model, preserving the newer materials and animation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Compared with PR 113 the forehead slopes down toward a lower, narrower snout in matched side and three-quarter views. Both sides and the jaw remain intact during swimming.
- [x] #2 Packed source, export, thumbnail, asset records and collision checks agree. Preserve the legacy WebGL fallback and other species.
- [x] #3 A geometry regression test covers the taper. Root verifies the running aquarium and tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Measure the previous and current snout sections. Correct the supplied Blender builder while keeping the original UV coordinates and joint weights. Rebuild the blue tang, sync its guide, and preserve the WebGL fallback. Verify the exported geometry, matched WebGPU views and motion, then run the full project checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-23. The original rounded mesh was too broad through the snout. Superseded the local study with the supplied PR 118 asset at 37adc6e, which better preserves a round eye and clear lip line. Reviewed WebGPU Max at 1440 × 900 and 2× in a local inspection build at ±90°, ±55° and 18°. The side and three-quarter comparison uses seed 24301 and time 1.50 s. Also checked the production swim, service link with external navigation intercepted, and matching settled Pause frames on both renderers with no browser errors.

The front 6% of the mesh now spans 8.6% of body length in width and 13.7% in depth, down from 11.1% and 21.9% on PR 113. The same new test fails on that mesh. Verified the supplied 11-bone source and three packed maps in Blender, both matching GLBs, thumbnail provenance, collision envelope, unchanged WebGL asset, runtime clip reset, 32 manifest files, typecheck, 22 script checks, 1,398 tests and production build. Corrected the asset notice, scoped the learned profile to the blue tang and used ascending smoothstep thresholds.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Accepted the tapered blue tang model from PR 118 following matched inspection and live testing. The regression test checks the exported shape at the snout and forehead. WebGL retains its existing mesh.
<!-- SECTION:FINAL_SUMMARY:END -->
