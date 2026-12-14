---
id: AQ-149
title: Migrate the live reef to native Three.js WebGPU with the WebGL fallback
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 21:05'
updated_date: '2026-12-14 02:48'
labels:
  - rendering
  - performance
dependencies: []
documentation:
  - docs/asset-evidence/reef-webgpu-20261213/README.md
ordinal: 185000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Offer an independently mergeable WebGPU alternative to PR 67. Preserve the aquarium, motion, service controls, and optimized WebGL path where native WebGPU is unavailable.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Native WebGPU renders the real reef with fish deformation, coral motion, lighting and water, and selects WebGL if unavailable.
- [x] #2 Verify renderer selection, service links, motion, pause, settings and comparative Max visuals and timings. Run tests, build and typecheck and publish an independent draft PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Share the PR 67 fallback. Integrate async WebGPU initialization with the existing simulation, port the active surface and animation shaders, then check the production build on real WebGPU and WebGL against the same scene.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified native WebGPU on Chrome 158 with an Apple Metal hardware adapter. Full Max at 2880 x 1800, five service links and the real GLBs after lazy load. Confirmed one main geometry draw per frame by counting GPU render passes. Simulated adapter denial and device loss both recover to the WebGL renderer. Paused frames and reduced motion were stable. Zoom reset recovered the camera position with slight pixel variation. All 1198 tests, typecheck and production build passed. Verified implementation handoff. Comparative measurements and the independent draft review are next.

Root reviewed both Max captures and 720 normally scheduled intervals per renderer. The first batch tied. In the repeat WebGPU averaged 37.31 ms against 52.41 ms for WebGL. Uncapped results and outliers are reported separately. GitHub checks passed for implementation commit 2562cec. Draft PR 68 targets main independently. PR 67 remains untouched at 097d164.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added native Three.js WebGPU with shared fish and coral animation, lighting from the scene depth, WebGL recovery and a paired comparison. Verified the two alternative drafts and left deployment to the user.
<!-- SECTION:FINAL_SUMMARY:END -->
