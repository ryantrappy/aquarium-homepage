---
id: AQ-131
title: >-
  Replace the purple live rock wash with varied brown limestone and local
  coralline growth
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 19:44'
updated_date: '2026-12-13 01:07'
labels:
  - rendering
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261212/README.md
ordinal: 167000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The arch, side walls and rubble show distinct earthy browns, taupe and exposed carbonate with isolated coralline patches under the existing blue light.
- [x] #2 Keep the pores, baked shading, coral and fish colors intact. Compare matched Max and Standard captures, check the assembled scene and update the handoff.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Separate source texture value from purple pigment. Layer natural mineral and coralline patches on rock and rubble only, compare against the Blender study and prior capture, then verify the build and suite.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-12. Rock and rubble retain textured relief with localized coralline patches. Arch sample changed from RGB (3, 10, 22) to (43, 33, 23) in Max and measured (44, 33, 23) in Standard. The sampled tang and sand were unchanged. All 1,155 tests, typecheck, build and Max browser controls passed. Matched 1440×900 Max capture in docs/asset-evidence/reef-realism-20261212/7.png.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Rock and rubble retain textured relief with localized coralline patches. Arch sample changed from RGB (3, 10, 22) to (43, 33, 23) in Max and measured (44, 33, 23) in Standard. The sampled tang and sand were unchanged. All 1,155 tests, typecheck, build and Max browser controls passed.
<!-- SECTION:FINAL_SUMMARY:END -->
