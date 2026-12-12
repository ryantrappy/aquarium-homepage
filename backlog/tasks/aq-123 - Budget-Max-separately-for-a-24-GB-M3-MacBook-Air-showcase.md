---
id: AQ-123
title: Budget Max separately for a 24 GB M3 MacBook Air showcase
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 04:56'
updated_date: '2026-12-12 13:37'
labels:
  - photorealism
  - performance
dependencies: []
references:
  - AQ-70.3
  - AQ-122
priority: high
ordinal: 159000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Give Max its own high-fidelity loading and decoded memory allowance with a measurable test. Preserve lower presets and explicit opt-in.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Separate Max, Medium and Standard asset budgets with automated checks covering the shipped reef and fish.
- [x] #2 Max loads full-detail artwork, reports measured resource and frame costs and states hardware and remaining verification gaps.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Inventory active assets across presets, estimate decoded surfaces and geometry, measure Max loading and frame behavior on the available 24 GB Mac, and enforce and document a provisional M3 Air target.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reproduced 50 unnecessary render resizes per 110 slow frames on each pinned tier. Fixed and verified zero, preserving 2× Max and 1.5× Medium. The production Max sample on M4 24 GB loaded all five links and 30 GLBs, 357,867,468 B, with 116.6 ms median and 166.7 ms p95. Target 24 GB M3 Air requires separate hardware testing. The upper memory allowance is provisional. Typecheck, build and 1,139 tests passed. See docs/asset-evidence/aq123/README.md.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Max receives separate 1 GiB scene and 3 GiB estimated texture budgets. The live three-tier asset tests enforce the limits. Removed redundant fixed-tier resizing. Frame cost remains under AQ-70.3 and AQ-76.
<!-- SECTION:FINAL_SUMMARY:END -->
