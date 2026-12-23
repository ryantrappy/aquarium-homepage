---
id: AQ-125
title: Bake assembly lighting for the Reef Fresh habitat
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 19:22'
updated_date: '2026-12-12 19:25'
labels:
  - rendering
dependencies: []
ordinal: 161000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The assembled Max reef supplies reproducible contact, sky and directional visibility for all delivery tiers.
- [x] #2 A matched browser view and tests show the bake integrates with existing caustics and fallback rendering.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Export the raised Max assembly through Three, trace hemisphere probes offline and sample the shared visibility texture during rendering. Inspect the Max view and test shader composition and lifecycle.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-12. Two 36-direction bakes matched byte for byte. Max and Standard loaded cleanly with brighter crowns and shaded mounts. Typecheck and 75 focused tests passed. Matched 1440×900 Max capture in docs/asset-evidence/reef-realism-20261212/1.png.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Two 36-direction bakes matched byte for byte. Max and Standard loaded cleanly with brighter crowns and shaded mounts. Typecheck and 75 focused tests passed.
<!-- SECTION:FINAL_SUMMARY:END -->
