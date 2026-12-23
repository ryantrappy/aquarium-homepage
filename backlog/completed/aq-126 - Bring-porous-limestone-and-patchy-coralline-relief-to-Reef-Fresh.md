---
id: AQ-126
title: Bring porous limestone and patchy coralline relief to Reef Fresh
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 19:25'
updated_date: '2026-12-12 19:27'
labels:
  - modeling
  - rendering
dependencies: []
ordinal: 162000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Pits, broken patches of coralline color and ledge highlights follow the live rock and rubble in 3D.
- [x] #2 A matched render and material tests verify the new surface without changing arch or eel collision geometry.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Use object-space multiscale noise and filtered height derivatives on the existing PBR normal. Compare exposed faces and shaded cavities, run the reef tests and retain the authored geometry.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-12. Reused the bundled CC0 Coral Ground 02 channels on live rock and rubble. Max and Standard rendered cleanly with intact arch and eel geometry. Typecheck and 67 focused tests passed. Matched 1440×900 Max capture in docs/asset-evidence/reef-realism-20261212/2.png.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Reused the bundled CC0 Coral Ground 02 channels on live rock and rubble. Max and Standard rendered cleanly with intact arch and eel geometry. Typecheck and 67 focused tests passed.
<!-- SECTION:FINAL_SUMMARY:END -->
