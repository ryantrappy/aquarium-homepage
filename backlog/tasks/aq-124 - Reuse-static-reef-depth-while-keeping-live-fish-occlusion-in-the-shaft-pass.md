---
id: AQ-124
title: Reuse static reef depth while keeping live fish occlusion in the shaft pass
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 13:45'
updated_date: '2026-12-12 13:52'
labels:
  - performance
  - photorealism
dependencies: []
references:
  - AQ-76
  - AQ-70.3
priority: high
ordinal: 160000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Begin the performance branch with a measurable reduction in repeated static geometry, preserving full-resolution Max, real fish and the moving light field.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Repeat frames draw less static reef geometry while fish update every frame and changes to the view invalidate cached depth.
- [x] #2 Check matched desktop and phone captures, measure active Max at 2×, and run build and regression checks.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Profile the parent, isolate static shaft depth, invalidate on camera, viewport, reef and context changes, and compare images and frame costs.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root compared the parent a4c9319 and the cached build. Max desktop fell from 7,670,785 to 6,341,707 submitted triangles in the matched frozen frame. SHA-256 matched at both viewports and the RGB comparison found zero changed pixels. Four 2x production runs had practically unchanged paired medians. Mean interval moved from 127.4 to 121.0 ms, within run variation. Five fish moved and froze, zoomed, reset and resumed with no browser errors. The 13 targeted tests, build and typecheck passed. See docs/asset-evidence/aq124/README.md. Further frame profiling belongs to AQ-70.3 and AQ-76.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Cached the depth of rigid reef meshes while preserving live fish occlusion and full Max settings. Root verified exact matched images at 1440 × 900 and 402 × 874, 1,329,078 fewer submitted triangles, correct zoom and pause behavior, typecheck, build and all 1,141 tests. A sustained FPS gain remains unproven.
<!-- SECTION:FINAL_SUMMARY:END -->
