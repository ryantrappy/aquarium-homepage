---
id: AQ-150
title: Break WebGPU fixture reflections into fine waterline highlights
status: Done
assignee:
  - '@root'
created_date: '2026-12-16 03:51'
updated_date: '2026-12-16 03:57'
labels:
  - rendering
  - photorealism
  - webgpu
dependencies: []
documentation:
  - docs/asset-evidence/aq150/README.md
ordinal: 197000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Provide an independent alternative to PR 72 retaining fine surface detail while reducing the panel grid and broad lens-like shapes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 WebGPU shows fragmented blue-white highlights over fine ripples with subdued fixture edges and dark gaps.
- [x] #2 Matched Max and Standard production comparisons show the whole tank and native detail against current main.
- [x] #3 Check motion, pause, reduced motion, WebGL parity, tests, typecheck and build.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Capture main at ad8b6ec. Preserve the shared wave field, tune the WebGPU lens falloff and fine ripple response, inspect stills and motion, then publish matched comparison boards and verify fallback and tests.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reviewed five trials and selected small crossed ripples with filtered coral reflections. Area above luma 150 fell from 8.27% to 1.49% on Max and 8.86% to 1.40% on Standard. Both displayed pairs match below row 299. Max pause and reduced-motion deltas zero. WebGL max difference 2/255. Production build, typecheck, 1,217 tests passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Published matched WebGPU comparison boards for an independent alternative to PR 72. The three fixture positions remain legible through smaller highlights. User visual selection pending.
<!-- SECTION:FINAL_SUMMARY:END -->
