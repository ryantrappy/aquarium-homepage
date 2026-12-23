---
id: AQ-161
title: Keep sailfin tang aligned with the rotated aquarium
status: Done
assignee:
  - '@root'
created_date: '2026-12-23 23:04'
updated_date: '2026-12-23 23:12'
labels: []
dependencies: []
references:
  - 'https://github.com/ryantrappy/aquarium-homepage/pull/123'
type: bug
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
PR #123 shows a Desjardins sailfin tang pointed vertically relative to the reef in mobile landscape mode. Finish the in-progress swimming and feeding correction on that branch.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Sailfin tang keep a natural pitch relative to the tank while cruising, turning near glass and approaching food, including nearly vertical targets.
- [x] #2 Regression tests exercise the triggering poses and preserve collision-safe navigation and feeding.
- [x] #3 Verify the sailfin and the reef together in WebGPU at 402×874 rotated and 1440×900 unrotated with the existing model.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Compare the PR screenshots with local changes and trace sailfin pitch from navigation and feeding into the shared tank transform.
2. Reproduce the nose-down pose, bound ordinary sailfin pitch and preserve collision-safe movement. Test near-glass movement, waypoint arrival and feeding against the PR baseline.
3. Run the full suite, typecheck and production build. Inspect WebGPU at both project sizes and refresh PR evidence.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review found that the partial patch modifies detours for all swimmers and its feeding test can pass without a feeding override. Verify movement as well as pose and limit unrelated behavior changes.

The PR baseline reached 1.5253 rad near the front glass (87.4°) and 0.4772 rad for a seeded overhead food pursuit. A general detour change reduced the clownfish host test to 1,336 frames against a minimum of 1,500. The focused revision keeps the sailfin on its existing rigid-disc limit and leaves the other species and the feeding algorithm intact. All 99 motion, feeding and anemone tests pass.

Root verified the motion changes on 2026-12-23. Six assertions in the expanded motion and feeding suite failed against PR head b7009d5. The corrected sailfin stays within 0.42 rad near the front glass and during vertical passage, respects the 0.44 rad feeding limit and takes bites. The exact mesh overhang test now passes for both tangs. All 1,426 tests in 133 files, typecheck (22 scripts), production build, diff check and backlog doctor pass.

Chrome WebGPU Max at 2× loaded the existing zebrasoma_desjardinii-copy model with 22 inhabitants. The stage measured 874×402 rotated clockwise at 402×874 and 1440×900 unrotated on laptop. Inspected swimming and feeding, verified Pause held the sailfin target and found zero console warnings, errors or failed requests. The raw and upright mobile images in docs/asset-evidence/aq159 show the same production frame. A fish near the front surface can still swim partly beyond the upper edge of the camera.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Kept the sailfin aligned with the reef by applying its existing pitch limits to vertical waypoints and blocked turns. The shared stage rotation, other species and model assets remain unchanged. Verified swimming, collision clearance and feeding with 1,426 passing tests and production WebGPU checks at both project sizes.
<!-- SECTION:FINAL_SUMMARY:END -->
