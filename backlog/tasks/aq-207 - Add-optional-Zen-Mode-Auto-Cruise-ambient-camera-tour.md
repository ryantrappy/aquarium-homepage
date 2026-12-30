---
id: AQ-207
title: Add optional Zen Mode Auto-Cruise ambient camera tour
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-27 15:08'
updated_date: '2026-12-30 02:18'
labels:
  - camera
  - ui
  - ux
dependencies: []
documentation:
  - docs/requirements.md
priority: medium
type: feature
ordinal: 46000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Zen Mode (H) already hides all HUD chrome for unobstructed viewing, and Follow-Cam (AQ-178) tracks individual fish smoothly. Combining them with an optional Auto-Cruise toggle lets the camera glide calmly between fish and scenic coral/clam viewpoints every 20-30 seconds as a living ambient wall display.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add an opt-in Auto-Cruise toggle inside Zen Mode (H) that smoothly cycles Follow-Cam between visible inhabitants and scenic tank viewpoints every 20-30 seconds
- [x] #2 Immediately pause or yield Auto-Cruise on manual zoom/click/keyboard input, exit cleanly with Zen Mode (H or Esc), and disable automatic camera motion under Pause or prefers-reduced-motion
- [x] #3 Preserve crisp front-on focus and avoid clipping into rock/coral geometry during camera transitions
- [x] #4 Add unit tests for tour scheduling/cancellation and verify live at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add pure Zen Auto-Cruise scheduler in src/rendering/scene/zen-auto-cruise.ts.\n2. Wire Cruise toggle and C shortcut + ?cruise=on in Zen Mode.\n3. Add subtle bottom-left Zen tour caption and yield cleanly on manual input, Pause, or prefers-reduced-motion.\n4. Verify with unit tests, full Vitest suite, typecheck, build, and live WebGPU Max captures at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented opt-in Zen Mode Auto-Cruise ambient camera tour (Cruise toggle, C shortcut, ?cruise=on) alternating every 24s between live Follow-Cam on visible inhabitants and habitat-aware front-on scenic viewpoints, yielding immediately on manual input and respecting Pause and prefers-reduced-motion. Verified with 193/193 test files (1,855/1,855 tests), typecheck, asset checks, production build, and live Chrome WebGPU Max QA at 1440x900 and 402x874 (0 console errors).
<!-- SECTION:FINAL_SUMMARY:END -->
