---
id: AQ-145
title: Separate and soften hammer coral tissue
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:24'
updated_date: '2026-12-13 20:29'
labels:
  - rendering
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 181000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The foreground hammer looks opaque and puddled.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Show translucent tissue with rounded hammer ends and distinct elevated heads, retaining attachment and motion.
- [x] #2 Verify macro and full reef renders, geometry and controls on the built site.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Inspect the mounted axes, vary tissue height and thickness and compare the revised scene against the same frozen view. Verify both asset tiers.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reviewed Max and Standard close-ups and production zoom. Rebuilt visibility. Geometry, material, typecheck, 1186 tests, production build and controls passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Raised and separated the hammer heads, rounded translucent edges and kept the foot fixed during sway.
<!-- SECTION:FINAL_SUMMARY:END -->
