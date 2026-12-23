---
id: AQ-160
title: Align WebGPU fin rays with the authored fin joints
status: Done
assignee:
  - '@root'
created_date: '2026-12-23 20:56'
updated_date: '2026-12-23 20:59'
labels: []
dependencies: []
references:
  - 'https://github.com/ryantrappy/aquarium-homepage/pull/119'
type: bug
ordinal: 116000
---

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The four affected species use their actual bind-pose fin roots, with regression coverage and matched captures.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Measure the authored pectoral joints, correct shader origins, test the GLBs, and review matching WebGPU views.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review found mid-fin ray origins. Compared four matched WebGPU stroke positions per species, with zero console errors. All eight fin tests and typecheck passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Aligned four profiles to the GLB fin joints and verified both sides. Matched captures in docs/asset-evidence/aq72.
<!-- SECTION:FINAL_SUMMARY:END -->
