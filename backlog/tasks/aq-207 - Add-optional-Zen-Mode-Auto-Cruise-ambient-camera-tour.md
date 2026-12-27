---
id: AQ-207
title: Add optional Zen Mode Auto-Cruise ambient camera tour
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:08'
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
- [ ] #1 Add an opt-in Auto-Cruise toggle inside Zen Mode (H) that smoothly cycles Follow-Cam between visible inhabitants and scenic tank viewpoints every 20-30 seconds
- [ ] #2 Immediately pause or yield Auto-Cruise on manual zoom/click/keyboard input, exit cleanly with Zen Mode (H or Esc), and disable automatic camera motion under Pause or prefers-reduced-motion
- [ ] #3 Preserve crisp front-on focus and avoid clipping into rock/coral geometry during camera transitions
- [ ] #4 Add unit tests for tour scheduling/cancellation and verify live at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->
