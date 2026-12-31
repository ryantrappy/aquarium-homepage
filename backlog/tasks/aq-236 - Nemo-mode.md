---
id: AQ-236
title: Nemo mode
status: Done
assignee:
  - '@root'
created_date: '2026-12-31 18:28'
updated_date: '2026-12-31 18:39'
labels: []
dependencies:
  - AQ-235
references:
  - 'https://www.pixar.com/finding-nemo'
  - 'https://aquacadabra.com/blogs/news/how-to-create-a-finding-nemo-fish-tank'
documentation:
  - AGENT_TASKS.md
  - src/rendering/proof/ASSET_NOTICES.md
priority: medium
type: feature
ordinal: 69000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Provide a reversible view of the six real fish species from the dentist office tank in the existing reef. Use original natural animals and keep unrelated residents out of this view.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Show exactly one ocellaris, yellow tang, royal gramma, Moorish idol, four-stripe damselfish and porcupinefish even with an empty, short or oversized roster.
- [x] #2 Each fish has the correct species identity, distinct appearance and animation. No unrelated fish, schoolmates or stale targets remain.
- [x] #3 Normal and Clown modes remain available, saved assignments stay intact and links remain accessible.
- [x] #4 Verify switching, controls, visuals and regression tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add Nemo to the existing per-device WebGPU selector. Fill six slots, preserve matching and remaining links, generate display-only residents for missing slots and keep excess shortcuts in Services without tank targets. 2. Use the three existing reef species and adapt project rigs at runtime for the idol, damselfish and porcupinefish with unique geometry, markings, previews and guide entries. 3. Verify exact membership, transitions, storage, larger and empty rosters, both project sizes, WebGL, and regression checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified six species, zero schoolmates, inspection and restoration in native Chrome WebGPU at 1440×900 Max with 27 demo links and at 402×874 Max with five private example links. The six native anchors and the renderer species list agreed. Extra links remained accessible with six Follow buttons. Switching to Clown and back, Pause, Resume, reload and the unchanged WebGL fallback passed. An empty private Standard tank showed six display-only fish, restored the Rio Negro habitat and returned to zero in Normal with only GET requests. An earlier reload during asset streaming logged texture warnings and a Standard clam fallback. A repeat after settling was clean. Tests cover 0, 1, 3, 5, 6 and 27 slots, motion of three adapted skins, disposal, service identity and collision-safe generated IDs. Root removed an unnecessary geometry release on clip errors before final review.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Nemo mode supplies six real reef fish and removes other swimmers without editing saved links. Verified both project sizes, WebGL fallback, 1,908 tests, typecheck, production build, 32 manifest files and all 27 runtime clips.
<!-- SECTION:FINAL_SUMMARY:END -->
