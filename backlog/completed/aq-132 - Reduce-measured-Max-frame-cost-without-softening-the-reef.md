---
id: AQ-132
title: Reduce measured Max frame cost without softening the reef
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 01:20'
updated_date: '2026-12-13 01:38'
labels:
  - performance
  - rendering
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261212/README.md
ordinal: 168000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Measure main, shadow and reflection work independently in the Max production view at 1440 × 900 with Retina resolution.
- [x] #2 Reduce a demonstrated source of repeated GPU work, compare matched frames with the prior branch and verify links, motion and tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Capture local production frames and WebGL pass statistics on the available 24 GB M4. Target the largest avoidable work, preserving resolution and all master assets. Verify against the pre-change view and report limitations for AQ-70.3 and AQ-76.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review at 4ea4282 compared 81 production WebGL frames per version and 360 uninstrumented intervals per version. Skipping main coral draws in isolation had the largest effect of the individual materials. Returning the original index after the overview fixed a one-pixel zoom discrepancy in the prototype. A second bake reproduced both files exactly. Tested all eight Max GLBs, stale masks, gaps, ambiguous depth, moved geometry, zoom, offscreen targets and restoration. Browser checks confirmed five service links, Pause, Resume, reduced motion and both dialogs. Initial service label positions can vary with load order. The underlying 2× image, zoom and reset and both 1× frozen views matched byte for byte. No Blender changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
AQ-132 skips 666,037 of 3,356,670 main triangles on the wide Max camera. The 24 GB M4 measured 41.1 to 38.0 ms mean and 33.4 ms median in both builds at 2880 × 1800. Shadow, reflection and shaft geometry remained intact. All 1,161 tests, typecheck and build passed. AQ-70.3 and AQ-76 retain the performance budget and native M3 Air work.
<!-- SECTION:FINAL_SUMMARY:END -->
