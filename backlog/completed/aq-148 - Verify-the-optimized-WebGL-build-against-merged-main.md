---
id: AQ-148
title: Verify the optimized WebGL build against merged main
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:53'
updated_date: '2026-12-13 20:58'
labels:
  - rendering
  - performance
dependencies: []
documentation:
  - docs/asset-evidence/reef-webgl-20261213/README.md
ordinal: 184000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Final cross-check of AQ-146 and AQ-147 on the merged PR 66 baseline at identical resolution.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Report paired production timings and matched native-pixel evidence, including the remaining performance gap.
- [x] #2 Verify all tests, build, browser controls and quality selection, and refresh the project checkpoint.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Run an alternating baseline comparison on the same machine. Verify controls, shader fallback, resolution and static and moving output. Record the results and prepare the review.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified the matched 2880x1800 captures and 360 motion intervals for each production build. M4 Chrome mean dropped from 36.76 to 24.91 ms. All 1192 tests, typecheck and production build passed. Browser checks confirmed 5 links, Pause, Resume, reduced motion and both dialogs. Max 1x and Standard kept 4 samples. A forced Max 2x copy error disabled filtering after one attempt with motion and controls intact. Reviewed the documentation and checkpoint. The M3 Air and sustained 60 fps remain unverified.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified the WebGL production comparison and fallback, published native detail crops and refreshed the project checkpoint for PR 67.
<!-- SECTION:FINAL_SUMMARY:END -->
