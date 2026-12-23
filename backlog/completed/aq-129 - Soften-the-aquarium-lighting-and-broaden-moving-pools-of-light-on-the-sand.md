---
id: AQ-129
title: Soften the aquarium lighting and broaden moving pools of light on the sand
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 19:35'
updated_date: '2026-12-12 19:38'
labels:
  - rendering
dependencies: []
ordinal: 165000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Broader caustics, a softer underwater gradient and more gradual shadow edges are visible with the reef still in focus.
- [x] #2 Shared motion and shadow gating remain intact through Pause and reduced motion, verified with browser and optics tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Broaden the shared sand projection, tune overhead shadow filtering and use a continuous, finite rear-wall gradient. Compare the fixed view and check live pause and reduced motion.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-12. Max shows broader light pools and filtered shadows. Standard browser frames matched exactly during Pause and reduced motion and changed on Resume. Both dialogs opened. Typecheck and 119 tests passed. Matched 1440×900 Max capture in docs/asset-evidence/reef-realism-20261212/5.png.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Max shows broader light pools and filtered shadows. Standard browser frames matched exactly during Pause and reduced motion and changed on Resume. Both dialogs opened. Typecheck and 119 tests passed.
<!-- SECTION:FINAL_SUMMARY:END -->
