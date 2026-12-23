---
id: AQ-143
title: Keep clownfish pectorals clear of the flanks
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:20'
updated_date: '2026-12-13 20:22'
labels:
  - rendering
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 179000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The inward stroke clips through the clownfish body at full width.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep both fins attached and clear through turns and the full stroke.
- [x] #2 Verify the actual skin in motion and compare rendered views.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Check bind poses, pivot around the fin roots and verify pauses, seeking and live steering.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root checked side and end views, host video, both fin edges in 360 poses, typecheck and 80 tests.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Recentered the clownfish stroke at the membrane attachment, retained steering and limited the inward sweep.
<!-- SECTION:FINAL_SUMMARY:END -->
