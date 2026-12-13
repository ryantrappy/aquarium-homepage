---
id: AQ-141
title: Verify full clownfish thickness while turning in the host anemone
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 15:50'
updated_date: '2026-12-13 15:53'
labels:
  - rendering
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261213/README.md
ordinal: 177000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The same preview scaling bug reported at the goby also affects loaded clownfish at the host. Exercise the shared fix with a mirrored preview, a real host placement and a moving fish.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Verify the model retains authored width through forward and rear views while swimming at the host anemone.
- [x] #2 Guard against negative preview scale leaking onto the animated model and check service access.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Test a mirrored lazy preview through an active turn, capture the four host views and verify live host behavior and the full suite.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified four Max views at the host and a separate live swim. All 1,004 sampled frames kept unit scale, including 709 near the host spanning head-on and rear headings. The delayed mirrored preview and five subsequent heading checks pass. All 1,181 tests, typecheck, production build and live links and controls passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified the shared model-loading fix on the clownfish and covered mirrored and head-on preview transitions through five headings in the lifecycle suite.
<!-- SECTION:FINAL_SUMMARY:END -->
