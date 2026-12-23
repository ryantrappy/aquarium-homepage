---
id: AQ-140
title: Restore the yellow watchman goby silhouette through head-on turns
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 15:45'
updated_date: '2026-12-13 15:50'
labels:
  - rendering
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 176000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user reports a paper-thin goby during turns. Check both the loaded GLB and the runtime transform, including thumbnail handoff.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Show rounded head and trunk depth through a turn while preserving the side profile and body length.
- [x] #2 Check the actual asset, lazy model handoff and link behavior with regression tests and rendered views.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Measure posed geometry, isolate runtime scaling and any collapsed cross-sections, correct the cause and verify a heading sweep.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reproduced the 0.28 X scale in live Max with the goby fifth and the preview facing forward. The same test failed before and passed after the shared handoff fix. Reviewed side, oblique, head-on and rear views at the burrow. Typecheck and 89 focused tests passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Restored the model width at the transition from preview artwork to a skinned fish. The original mesh, uniform size, service link and heading are preserved.
<!-- SECTION:FINAL_SUMMARY:END -->
