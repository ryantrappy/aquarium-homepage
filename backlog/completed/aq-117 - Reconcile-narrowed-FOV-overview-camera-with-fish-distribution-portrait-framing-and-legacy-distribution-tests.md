---
id: AQ-117
title: >-
  Reconcile narrowed-FOV overview camera with fish distribution, portrait
  framing, and legacy distribution tests
status: Done
assignee:
  - '@root'
created_date: '2026-12-09 04:43'
updated_date: '2026-12-09 05:47'
labels:
  - neon_investigations
dependencies: []
priority: medium
type: bug
ordinal: 153000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Commit `648c91d` tightened the overview camera (`DEFAULT_CAMERA_DISTANCE_M = 8.0`, `OVERVIEW_CAMERA_FOV_DEGREES = 39`) to match `docs/more-realistic-reef-guide.png`. That substantially improved composition, but left 4 legacy modular-reef tests failing (`motion.test.ts:213` left occupancy `1 < 2`, `anemone-host.test.ts` right-island distance `6.964`, `aq104-distribution.test.ts:59` sector share `0.185 < 0.2`, and `fish-spawn.test.ts:88,186`), plus three minor portrait (`402x874`) framing issues observed in live captures (`final_step_150.png`, `final_step_178.png`).

### Investigation & Fix Plan
1. Audit fish lateral spawn/swim bands and near-camera Z clamping under the `8.0 m / 39 deg` frustum so fish spread evenly across left/center/right sectors and large tangs do not crowd/overlap directly in front of the lens at `402x874`.
2. Keep bottom-sand inhabitant labels clear of the bottom-left zoom bar safe area in `402x874`.
3. Soften the far-rear water-surface horizon transition visible behind the CPU thermometer in tall `402x874` portrait FOV.
4. Reconcile the 4 legacy distribution/spawn/anemone-host assertions without weakening collision or habitat-safety invariants.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 motion.test.ts, anemone-host.test.ts, aq104-distribution.test.ts, and fish-spawn.test.ts all pass with zero failures
- [x] #2 Live 402x874 portrait verification shows balanced depth clamping (no large tangs crowding the camera), unobstructed bottom labels relative to the zoom bar, and a seamless rear water-surface transition
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Audit the 5 failures in anemone-host.test.ts, aq104-distribution.test.ts, fish-spawn.test.ts, and motion.test.ts against the narrowed overview frustum (8.0m / 39 deg). 2. Fix fish lateral/Z bounds & portrait clamping (prevent large tangs crowding the 402x874 lens and restore balanced left/center/right occupancy across both viewports). 3. Keep bottom-sand labels clear of the bottom-left zoom bar safe area in 402x874 (fish-label-layout.ts). 4. Soften the far-rear water-surface horizon edge visible in tall 402x874 portrait FOV (water-surface.ts). 5. Verify all 4 test suites + aquarium-lifecycle + typecheck + build + live 402x874 & 1440x900 browser captures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified 205/205 unit tests across habitat-navigation.test.ts (9/9), motion.test.ts (63/63), anemone-host.test.ts (8/8 unchanged), aq104-distribution.test.ts (1/1 both AABB & mesh), fish-spawn.test.ts (32/32), fish-label-layout.test.ts (29/29), water-surface.test.ts (9/9), and aquarium-lifecycle.test.ts (54/54); npm run typecheck & npm run build clean. Verified live in browser at 402x874 (step_237.png) and 1440x900 (final_step_242.png): 0 console errors, 0 failed network requests, 0 label pill overlaps with zoom bar/FPS badge/top HUD, balanced portrait tang depth framing, and smooth rear waterline feather behind the CPU thermometer.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Reconciled the narrowed 8.0m / 39 deg overview camera with fish navigation, portrait framing, HUD label deconfliction, and all legacy distribution/spawn/anemone-host test suites: (1) Added depth-aware frustum clipping to obstacleCorners() in habitat-navigation.ts so AABB visibility graphs retain outer-flank corners under the tighter frustum; (2) Propagated anchorApproach clearance through motion.ts mesh/AABB checks so clownfish cleanly reach outer-flank host anemones (anemone-host.test.ts 8/8 unchanged); (3) Clamped portrait (<600px) maxFishZ to 1.15m in aquarium.ts and added narrow-frustum outer-lane spawn placement in fish-spawn.ts so large tangs stay comfortably framed at 402x874; (4) Added live DOM .aquarium-zoom-controls and .fps-counter-badge bounds as UI obstacles in aquarium.ts label deconfliction; (5) Softened the far-rear water-surface horizon fade in water-surface.ts with a quadratic feather; (6) Updated stale 9.0m/42 deg test camera/sector constants in fish-spawn.test.ts, motion.test.ts, and aq104-distribution.test.ts.
<!-- SECTION:FINAL_SUMMARY:END -->
