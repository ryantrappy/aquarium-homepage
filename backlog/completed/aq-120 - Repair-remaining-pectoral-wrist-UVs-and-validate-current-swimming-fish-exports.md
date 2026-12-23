---
id: AQ-120
title: Repair remaining pectoral wrist UVs and validate current swimming fish exports
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 04:00'
updated_date: '2026-12-12 04:05'
labels:
  - neon_investigations
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/aq119/README.md
type: bug
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Blender audit found 60 vertices per fish sampling beyond the fin patch on copperband butterflyfish, flame angelfish, lyretail anthias, mandarin dragonet and both wrasses. The current reef movement checks still identify pre-PBR blue tang and clownfish files.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 All 12 sculpted runtime fish use the intended texture patch for every indexed pectoral vertex, with source textures and animation retained.
- [x] #2 The current exported fish have a fresh movement report and the source-pinned blue tang and clownfish route checks pass without weakening bounds.
- [x] #3 The six corrected files are saved, exported, synced, visually checked and covered by a regression test.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Check the indexed fin primitive of each exported fish. Apply only the corrected wrist mapping to the six affected saved sources and sync. Compare non-UV data and Cycles results. Generate current source-bound clip measurements, verify the legacy cave and hosted routes and rerun the full suite.

The fresh envelope run rejected all twelve dual-material fish because Three.js splits them into two SkinnedMesh objects. Validate both index streams only if they share a single geometry and skin frame. Keep separate mesh frames unsupported and test malformed secondary primitives.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review verified the six Cycles profiles, 18 packed image matches and byte equality outside TEXCOORD_0. The new regression test caught 60 stray vertices per affected species before repair. All 12 now pass. The 15 bounded fish reproduced byte-identical measurements. The multi-mesh Yellow Tang is explicitly excluded. Blue Tang and clownfish route tests pass at unchanged thresholds. Build, typecheck, runtime clip playback and 1,131 tests passed with the AQ-121 packaging fix.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Repaired the six remaining fin texture mappings and validated both draws of shared fish rigs. Saved the packed sources, synced GLBs and recorded Cycles profiles and repeatable movement data.
<!-- SECTION:FINAL_SUMMARY:END -->
