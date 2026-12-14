---
id: AQ-146
title: Reduce WebGL antialiasing cost on the Max Retina reef
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:43'
updated_date: '2026-12-13 20:49'
labels:
  - rendering
  - performance
dependencies: []
documentation:
  - docs/asset-evidence/reef-webgl-20261213/README.md
ordinal: 182000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User authorized renderer improvements after PR 66. The full-resolution WebGL baseline spends substantial time on multisampling, especially with dense coral. Preserve the fish, lighting and native resolution.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Measure full-resolution production performance and compare matched images against 3f0978d.
- [x] #2 Keep sharp edges, preserve other quality paths and verify controls, resizing and resource lifecycle.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Compare native, multisampled and edge-filtered WebGL at the same resolution. Check matched scenes and keep the best quality and frame time tradeoff.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified 2880 by 1800 production frames, native-pixel crops, four timing runs, controls, 78 focused checks and typecheck. Mean frame time dropped by 24%, median remains above budget.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Selected WebGL edge filtering for Max at 2x after measuring hardware sampling, raw single sampling and FXAA.
<!-- SECTION:FINAL_SUMMARY:END -->
