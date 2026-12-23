---
id: AQ-138
title: Vary first swim headings and depth across the Reef Fresh view
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 15:31'
updated_date: '2026-12-13 15:37'
labels:
  - rendering
  - photorealism
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 174000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Photo review 5 of 6 for Reef Fresh. Preserve native sources and verify the change in the assembled scene.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use readable opposing oblique headings and separate the depth of nearby fish with clearance checks intact.
- [x] #2 Keep the isolated profile preset repeatable and verify live and frozen views and spawn tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Trace the frozen pose override, integrate seeded headings and depth preferences, test initial spacing and compare renders.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review. Max showed three rightward and two leftward headings. A camera round trip preserved all five poses. Live controls, typecheck and 133 focused tests passed.

Full suite follow-up. A lifecycle assertion still required the old fixed heading in simulation state. Verified the actual root rotation and reported heading in macro, preserved swim heading through an advance and restored that heading in the wide view. All 58 lifecycle checks passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
vary initial swim headings and stage the center lane closer. See the matched Max frame in the evidence document.
<!-- SECTION:FINAL_SUMMARY:END -->
