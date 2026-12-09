---
id: AQ-117
title: >-
  Reconcile narrowed-FOV overview camera with fish distribution, portrait
  framing, and legacy distribution tests
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-09 04:43'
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
- [ ] #1 motion.test.ts, anemone-host.test.ts, aq104-distribution.test.ts, and fish-spawn.test.ts all pass with zero failures
- [ ] #2 Live 402x874 portrait verification shows balanced depth clamping (no large tangs crowding the camera), unobstructed bottom labels relative to the zoom bar, and a seamless rear water-surface transition
<!-- AC:END -->
