---
id: AQ-178
title: Add follow-cam fish tracking and live species field-guide inspection
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-29 01:10'
labels:
  - camera
  - ui
  - ux
dependencies: []
documentation:
  - docs/requirements.md
  - docs/reef-fish-roster.md
  - docs/fish-behavior-design.md
priority: medium
type: feature
ordinal: 19000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Inspecting a fish currently zooms the camera to its static position at click time (`zoomStateForFishPosition`), so active swimmers immediately leave the frame while their inspect card is open. Smooth front-on tracking plus live biological activity details turns inspection into an engaging reef field guide without slowing down direct service launches.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While inspecting a focused fish (display-only fish or via a compact `Follow` control on the inspect card or Services modal), smoothly track the fish live in front-on view clamped within `FOCAL_TARGET_BOUNDS` and `MIN_CAMERA_POSITION_Z_M` without clipping glass or rock.
- [x] #2 Display the fish common name, scientific name, habitat note, live behavior activity (such as Cruising, Grazing, Hosting, Schooling, Foraging, or Sheltering), Previous/Next fish cycle buttons, and a one-click `Open service` action for linked entries.
- [x] #3 Release follow-tracking cleanly on manual pan/drag, zooming out to overview, `Esc`, or `Reset view`, while keeping direct linked-fish clicks working seamlessly.
- [x] #4 Add unit tests for clamped follow-target damping, fish cycling, and release triggers, and verify at `1440x900` and `402x874` (including rotated mobile portrait mode).
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Status reconciled under AQ-204: PR #131 (commit a961433) merged all four ACs onto main; live tests in aquarium-lifecycle.test.ts confirm follow-cam tracking, live field-guide inspection, fish cycling, release triggers, and rotated 402x874 mobile portrait release.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented clamped live follow-cam fish tracking, species field-guide inspection with live behavior activity and Previous/Next cycling, and clean release triggers across desktop and rotated mobile portrait (merged in PR #131, status reconciled in AQ-204).
<!-- SECTION:FINAL_SUMMARY:END -->
