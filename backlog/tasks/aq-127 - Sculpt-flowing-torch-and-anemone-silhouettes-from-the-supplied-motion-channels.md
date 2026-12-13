---
id: AQ-127
title: Sculpt flowing torch and anemone silhouettes from the supplied motion channels
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 19:28'
updated_date: '2026-12-12 19:30'
labels:
  - modeling
  - rendering
dependencies: []
ordinal: 163000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Requested aquarium_redux realism comparison follow-through on the active Reef Fresh homepage. Keep existing interaction and assets intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Both colonies have tapered curved strands, individual lengths and rounded lit tips with planted roots.
- [x] #2 Recomputed bounds and refreshed visibility follow the shaped geometry while pause and reduced motion remain available.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Use the authored phase and length attributes on assembly-owned buffers. Keep the caps attached through a shared sway envelope, rebuild the light field and check both tiers in Chrome.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-12. Rebaked the assembled reef after correcting inward tube winding and coupling cap motion. Both tiers rendered cleanly. Typecheck and 21 checks passed including real Max ring radii and stopped sway. Matched 1440×900 Max capture in docs/asset-evidence/reef-realism-20261212/3.png.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Rebaked the assembled reef after correcting inward tube winding and coupling cap motion. Both tiers rendered cleanly. Typecheck and 21 checks passed including real Max ring radii and stopped sway.
<!-- SECTION:FINAL_SUMMARY:END -->
