---
id: AQ-134
title: Control fish glare and fin transmission in the Reef Fresh tank
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 15:21'
updated_date: '2026-12-13 15:23'
labels:
  - rendering
  - photorealism
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 170000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Photo review 1 of 6. Address excessive reflections on the five service fish in the current tank. The broader species and source art reviews remain separate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Preserve body pigmentation and eye highlights while softening overhead glare on loaded fish.
- [x] #2 Improve light through fins, verify in Max and cover shader setup with tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Inspect loaded materials, tune light by part, check shader and capture the matched frame.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review. Max loaded all five fish. The yellow belly, blue stripe and clownfish bars retain pigment. Typecheck and 21 focused tests passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
soften fish reflections and backlight thin fins. See the matched Max frame in the evidence document.
<!-- SECTION:FINAL_SUMMARY:END -->
