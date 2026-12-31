---
id: AQ-235
title: Oops all clownfish (clown mode)
status: Done
assignee:
  - '@root'
created_date: '2026-12-31 18:23'
updated_date: '2026-12-31 18:28'
labels: []
dependencies: []
documentation:
  - AGENT_TASKS.md
priority: medium
type: feature
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Let visitors temporarily turn the reef into a collection of different clownfish without reconfiguring their service fish.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A reversible reef control changes every fish to an animated clownfish with visibly distinct variations across the tank.
- [x] #2 Demo and private links, display-only fish and saved assignments survive entry and exit. Other habitats remain intact.
- [x] #3 Tests and browser checks cover switching, appearance and working controls.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add a local reef stocking preference in Settings and the demo popover. Project service slots into a temporary roster for the scene and Services while keeping the editor on original assignments. 2. Apply individual pigment variations to cloned WebGPU ocellaris materials, retaining their existing rig and animation. 3. Exercise the settings, links, roster changes, both project sizes and fallback, then run checks and review.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review verified all six per-instance WebGPU pigment paths, the original editor/export input, unchanged freshwater and WebGL selection, display-only labels and the switch back to Normal. Chrome WebGPU Max at 1440×900 (demo, 5 and Max 27) and 402×874 (private examples) preserved link destinations and IDs, field guide names, Pause and Resume. WebGL showed the ordinary tank without the selector. No browser errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added reversible clownfish stocking with six variations on the existing articulated model. Verified 1,896 tests, typecheck, production build, Chrome checks at both sizes and git diff --check.
<!-- SECTION:FINAL_SUMMARY:END -->
