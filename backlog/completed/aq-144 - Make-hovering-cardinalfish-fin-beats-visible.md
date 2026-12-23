---
id: AQ-144
title: Make hovering cardinalfish fin beats visible
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 20:22'
updated_date: '2026-12-13 20:24'
labels:
  - rendering
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 180000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Banggai pectorals look motionless. Check movement and membrane visibility.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep fins visible and moving at hover without accelerating the entire fish.
- [x] #2 Verify both free edges, pause behavior and rendered changes with the shipped asset.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Review the bound clip, measure the side profile and set a controlled pectoral stroke tied to active simulation time.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified the full-stroke and turn checks, matched Max renders, pause and live motion, 91 focused tests and typecheck.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Restored the visible cardinalfish pectoral stroke at hover and kept the silver rays translucent.
<!-- SECTION:FINAL_SUMMARY:END -->
