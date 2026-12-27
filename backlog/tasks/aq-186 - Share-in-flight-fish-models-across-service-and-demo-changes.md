---
id: AQ-186
title: Share in-flight fish models across service and demo changes
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 00:57'
updated_date: '2026-12-27 01:03'
labels:
  - rendering
  - performance
  - reliability
dependencies: []
priority: medium
type: bug
ordinal: 27000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
With the fourth demo fish still decoding, adding a fifth requested royal-gramma.glb twice on desktop and phone WebGPU. The same three images decoded twice and the new species remained a preview while both background slots were occupied.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep at most one background load per species through overlapping roster changes. Preserve the two-slot limit and allow a different species to make progress.
- [x] #2 Upgrade only current fish and schoolmates when a pending model arrives. Removing and adding a species back, or retrying a failed load after a later update, must remain safe.
- [x] #3 Add regression coverage and repeat the delayed decode with real assets at 1440×900 and 402×874. Verify the combined branch with the latest main, including both powerhead and cleaning station controls.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Integrate the latest main without losing pump or cleaner controls, then reproduce overlapping requests in the lifecycle harness.
2. Track in-flight species through completion, fail safely and update the current inhabitants only.
3. Hold the royal gramma textures in production Chrome, add the fifth fish, then confirm one fetch and three decodes. Run tests, typecheck and build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before the change, adding the fifth fish during a held royal gramma decode fetched the same model twice on both project sizes and decoded six images. Two new regression cases failed. After the fix, Chrome WebGPU and WebGL each fetched it once and decoded three images at 1440×900 and 402×874. The Banggai cardinalfish completed before releasing the gramma in all four sessions. Build, typecheck, 22 script checks and all 1,501 tests passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 01:03
---
Root review. Confirmed a two-species limit while in flight, current clones only, safe retry, the latest startup roster and restored look-dev tracking after removal and re-addition. Combined main e36836b with the pump controls in 048176e. Both source diffs matched their parents outside the single controller declaration. Verified active and paused cleaner and pump behavior with isolated production fixtures at both sizes. A separate session-denial issue is being tracked independently.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Share pending fish models across aquarium changes. Preserve the second loading slot, upgrade only current fish, and keep the latest roster and look-dev capture consistent.
<!-- SECTION:FINAL_SUMMARY:END -->
