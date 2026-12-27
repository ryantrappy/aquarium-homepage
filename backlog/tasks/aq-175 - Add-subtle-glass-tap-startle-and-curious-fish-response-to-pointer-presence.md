---
id: AQ-175
title: Add subtle glass-tap startle and curious fish response to pointer presence
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:07'
labels:
  - behavior
  - interaction
  - ux
dependencies: []
documentation:
  - docs/fish-behavior-design.md
  - docs/requirements.md
priority: low
type: enhancement
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Viewers naturally expect fish in a glass tank to notice nearby movement or a light tap on the pane. Adding subtle, species-aware pointer awareness makes the reef feel alive and responsive without interfering with service clicks, upper-water feeding, or camera panning.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Allow inquisitive mid-water species (such as tangs, clownfish outside deep host nesting, and grouper) to subtly orient or drift nearer a calm resting pointer over open mid-tank water while respecting all obstacle clearance and species depth bands.
- [x] #2 Support an intentional double-tap or knock on open mid/lower glass that renders a faint glass ripple cue and triggers a localized brief cover dart in nearby shy species (such as firefish, watchman goby, royal gramma, and blenny), recovering smoothly without colliding with rock or coral.
- [x] #3 Provide a Settings toggle to disable pointer/glass reactivity, suspend it during Pause, `prefers-reduced-motion`, and open dialogs, and keep fish clicks, upper-water feeding, powerhead taps, and camera drags strictly higher priority.
- [x] #4 Add unit tests for gesture separation, species gating, and recovery, and verify at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented subtle species-aware pointer curiosity and intentional open-glass double-tap cover-dart startle with faint refractive glass-tap ripple cue and a Settings toggle ('Pointer & glass reactions'). Suspended automatically during Pause, prefers-reduced-motion, and open dialogs, with strict priority preserved for fish links, upper-water feeding, powerhead taps, and drags. Verified with typecheck, full Vitest suite (135/135 test files, 1,448/1,448 tests), production build, and live Chrome WebGPU Max at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
