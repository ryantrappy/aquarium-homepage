---
id: AQ-137
title: Gather torch coral tentacles into a soft moving canopy
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 15:29'
updated_date: '2026-12-13 15:31'
labels:
  - rendering
  - photorealism
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 173000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Photo review 4 of 6 for Reef Fresh. Preserve native sources and verify the change in the assembled scene.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Create denser, curved and overlapping shafts with attached terminal beads and anchored bases.
- [x] #2 Coordinate motion in a shared current and verify static, paused and moving views.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Shape the supplied torch strands, synchronize their flow, verify geometry and animation, then update the lighting bake.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review. Verified the torch at 0.25 and 2.75 seconds and rebuilt visibility. Typecheck and 21 reef tests passed, including Pause and reduced motion.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
bend overlapping torch coral strands in a shared current. See the matched Max frame in the evidence document.
<!-- SECTION:FINAL_SUMMARY:END -->
