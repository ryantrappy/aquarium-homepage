---
id: AQ-165
title: Set the powerhead against the rear glass with an inset traffic display
status: Done
assignee:
  - '@root'
created_date: '2026-12-26 00:38'
updated_date: '2026-12-26 00:43'
labels: []
dependencies: []
documentation:
  - AGENT_TASKS.md
  - docs/network-traffic-source.md
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The side powerhead still looks close, and the floating inspection card feels separate. The user wants a more distant pump with the stats built into the model.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Seat the powerhead against the back glass with a smaller projected silhouette and retain the sideways discharge.
- [x] #2 Integrate readable traffic and status into the housing with no detached panel, preserving motion, source, privacy and accessibility behavior.
- [x] #3 Verify geometry and regression tests, WebGPU at both project sizes and the unchanged WebGL fallback.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Move the magnetic pad onto the back glass and reduce the apparent size while keeping the nozzle aimed left. Restore the normal tank width. 2. Build a bevelled motor housing around a small two-line, depth-tested rate display. Keep inspection on the same surface and retain accessible details. 3. Test rear contact, screen fit, motion and status behavior, then review both project sizes and the fallback in Chrome.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review verified the magnetic pad meets the back pane and the nozzle still points left. Chrome showed roughly one-third less height for the powerhead and a smaller footprint. The inset rates use cyan down and amber up arrows. Hover and tap raise the backlight inside the same bezel. An early Chrome capture showed a patch of false color on the left coral that was absent on repeat and final review runs.

Root verified screen containment, projected size, rear contact and discharge direction with geometry tests. Chrome WebGPU Max at 1440×900 and 402×874 showed the recessed rates using local fixtures. Hover, tap, zoom, Pause, reduced motion, stale, unavailable, Hidden and original WebGL pump checked. Typecheck, production build, git diff --check, all 134 test files and 1,435 tests passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Mounted a smaller leftward powerhead against the rear glass. Built a backlit two-line display into the motor and removed the detached inspection panel and side-pane adjustment. Verified the final visualization at both project sizes, the fallback and all regression tests.
<!-- SECTION:FINAL_SUMMARY:END -->
