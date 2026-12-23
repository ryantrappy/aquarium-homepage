---
id: AQ-147
title: Combine light shafts and Retina edge filtering in one screen pass
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:50'
updated_date: '2026-12-13 20:53'
labels:
  - rendering
  - performance
dependencies: []
documentation:
  - docs/asset-evidence/reef-webgl-20261213/README.md
ordinal: 183000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Retina edge filter and additive shafts currently draw back to back at full resolution.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Remove a full-buffer draw when both effects run, retaining the independent light pass and fallback on error.
- [x] #2 Check the actual 2x reef image, runtime performance and existing controls.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Combine compositing after the raymarch, preserve the dark and bright areas and remeasure against the standalone filter. Verify resource handling, resize, and fallback on other tiers.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified a single composite after the raymarch and mean image differences below 0.004 of 255. Build, typecheck, 82 tests, Max and Standard controls passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Combined the WebGL shaft and edge draws at full resolution and retained the additive fallback.
<!-- SECTION:FINAL_SUMMARY:END -->
