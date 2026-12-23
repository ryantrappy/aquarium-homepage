---
id: AQ-130
title: Set fish scale against the reef and give schools more front-to-back travel
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 19:39'
updated_date: '2026-12-13 01:06'
labels:
  - rendering
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261212/runtime-fish-envelopes.json
ordinal: 166000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Large fish take less of the fixed view while species ratios, link sizes and service behavior remain intact.
- [x] #2 Configured groups use deeper water around the arch, with clearance, individual depth bands and non-link schoolmates preserved.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Tune the shared tank scale and clearance-safe spawn and route preferences. Check a configured school, the example links and Max and Standard captures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-12. All species share 0.12 visible units per inch with original navigation margins and the moray head fixed at its cave. Max showed 13 fish and five links in the temporary school configuration. Standard links, Pause and dialogs worked. Typecheck, 217 focused tests and 162 checks after refining school spacing passed. Matched 1440×900 Max capture in docs/asset-evidence/reef-realism-20261212/6.png.

Root review of the full suite found two additional scale-sensitive checks in the older modular habitats. Recheck the fitted body certificates at the new visible size and verify that the NSA cave still conceals the cut back of the eel. Retain the original collision tests and historical AQ-58 measurements.

Root recheck 2026-12-12. Updated fitted-body evidence from the runtime verifier and preserved the old tang contact check alongside it. The new clip meets the cave wall. The augmented turn resolves in 16 offline subdivisions. The modular NSA layout keeps the clipped tail behind the front ledge with a clear head and the Reef Fresh head stays put. All 1155 tests, typecheck, production build, and Max motion and dialog checks passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
All species share 0.12 visible units per inch with original navigation margins and the moray head fixed at its cave. Max showed 13 fish and five links in the temporary school configuration. Standard links, Pause and dialogs worked. Typecheck, 217 focused tests and 162 checks after refining school spacing passed.
<!-- SECTION:FINAL_SUMMARY:END -->
