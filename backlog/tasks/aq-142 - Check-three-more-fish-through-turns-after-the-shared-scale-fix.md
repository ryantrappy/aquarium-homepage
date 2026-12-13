---
id: AQ-142
title: Check three more fish through turns after the shared scale fix
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:15'
updated_date: '2026-12-13 20:20'
labels:
  - rendering
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 178000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User reports thin McCosker’s flasher wrasse, flame angelfish and lyretail anthias. Confirm the shared path and inspect the actual models at full thickness.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check all three species during delayed model loading and from several headings.
- [x] #2 Correct any residual volume issues while preserving species proportions and cover the three in regression checks.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Measure body depth independently of fin span, inspect live handoffs and compare side and end views before deciding on shape adjustments.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root compared controlled Max views at four headings. Previous load left all six roots at 0.28. Current load restored 1. Typecheck and 63 lifecycle checks passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified the shared preview fix on the wrasse, flame angelfish and lyretail. Added regression cases and retained original body proportions.
<!-- SECTION:FINAL_SUMMARY:END -->
