---
id: AQ-202
title: >-
  Add multi-food feeding modes with floating pellets, sinking algae wafers, and
  drifting reef plankton
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-27 15:07'
updated_date: '2026-12-28 13:30'
labels:
  - feeding
  - behavior
  - webgpu
  - ui
dependencies: []
documentation:
  - docs/fish-behavior-design.md
  - docs/requirements.md
priority: medium
type: feature
ordinal: 41000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Different reef inhabitants feed in distinct water-column zones. Offering selectable or cycling food types via Feed (F) lets mid-water swimmers chase floating pellets, tangs/blennies/crabs graze sinking algae wafers on the sand and rock, and garden eels/anthias/chromis respond to a drifting plankton cloud.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Support three $0 procedural food types (floating pellets, sinking algae wafers, and a fine drifting plankton cloud) selectable from a compact Feed control option or cycle without cluttering the main tank HUD
- [x] #2 Drive species-appropriate feeding attraction: mid-water swimmers target pellets, herbivores and benthic crabs converge on sinking wafers, and planktivores/garden eels stretch into and dart through drifting plankton
- [x] #3 Keep keyboard shortcut F working immediately, freeze particle motion during Pause, and respect reduced motion
- [x] #4 Add unit tests for food physics and species preferences and verify visually at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Keep Feed and F immediate with the current mixed pinch as the initial selection. Add a compact, keyboard-accessible food selector for the three additional presets in the WebGPU tank.
2. Add procedural food appearances and physics for buoyant pellets, fast sinking wafers that settle on clear surfaces, and a suspended cloud that follows reef current. Keep legacy drop and rendering behavior.
3. Extend food selection and pursuit with diet-specific thresholds, preserve existing path safety, and let garden eels intercept nearby plankton without leaving their burrows.
4. Verify the chooser, existing keyboard and motion guards, collision-checked paths, settling, preferences and eel strikes with focused tests and typecheck. Hand off browser verification at both target viewports.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
A chevron beside Feed opens the WebGPU food chooser. Closing it returns focus to the trigger. The selected preset applies immediately to Feed, F and the upper-water click. The existing Reef mix remains the initial preset and the WebGL behavior. All three additions are procedural.

Five focused simulation files passed 32 tests. Evidence includes floating pellets staying near the entry plane for the first two seconds and sinking after waterlogging, wafers resting on a collision-checked ledge and on sand, plankton drifting faster with current and expiring, and actual bites by clownfish, yellow tangs, hermit crabs, anthias and a burrow-bound garden eel. Path tests confirmed blocked movement and bites do not pass through obstacles. Ten focused component and scene lifecycle checks verified the chooser, F and Feed routing, legacy WebGL, Pause freezing plankton matrices, and reduced-motion feed guards.

Root to verify Max at 1440×900 and 402×874. Select a mode, then press Feed or F. Look at the upper waterline during the first several seconds for floating pellets, recheck the fore-reef and rock around five seconds for grounded wafers, and watch the drifting plankton immediately, including over the foreground burrows when garden eels are stocked. The edits are present in the assigned worktree on its original base.

Production review on 127.0.0.1:5398 passed on native Chrome WebGPU Max at 1440×900 and rotated 402×874 with the Max roster. Feed displayed floating pellets at the waterline, F dispensed algae wafers that settled on sand, and upper-water click/tap dispensed plankton in the water column and beside the eel burrows. Chooser dimensions fit both viewports, focus returned on Escape, and the current selection persisted after Pause/resume. Both paused screenshot pairs matched pixel for pixel. Reduced motion blocked new drops. Forced WebGL preserved immediate Feed/F and showed no chooser. All three runs had zero console errors, warnings or failed requests. Integrated validation passed 1,733 tests, typecheck and production build. Temporary screenshots are in /private/tmp/aquarium-audit-1226/foods202-{desktop,phone}-{chooser,pellets,wafer-ground,plankton}.png.

Forced WebGL also passed at 402×874 with zero console errors, warnings or failed requests. A separate Chrome fixture simulated unexpected WebGPU device loss after choosing Reef plankton. The app switched to WebGL, cleared the chooser and selection display, and F resumed the original mix. The fixture emitted only the expected device-loss warning. Screenshot /private/tmp/aquarium-audit-1226/foods202-loss-fallback.png.

Root review on base 3b824a3. Verified types, 22 script checks, production build and 1,733 tests across 167 files. Reviewed the Max roster captures, chooser, resting wafers, surface pellets and plankton cloud at both sizes along with the simulation tests for feeding preferences, obstacle clearance and interception. Captures under docs/asset-evidence/aq202/.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @Sol
created: 2026-12-28 05:52
---
Ready for Root integration and visual review. The selected-food paths, chooser and motion guards passed 42 focused tests. npm run typecheck passed, including syntax validation of 22 scripts. git diff --check passed.
---

author: @root
created: 2026-12-28 13:30
---
Root review. The food selector leaves a single-action Feed button and shortcut available. Mobile controls remain within the stage. Golden pellets sit at the surface, green wafers settle, and plankton is available to burrow dwellers. The unchanged WebGL menu and device-loss recovery passed. The two paused pairs matched exactly. The patch merges cleanly with the fish hinge updates in PR 151.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a WebGPU food selector with three procedural food behaviors, species-specific pursuit, collision checks, garden eel feeding and the original mixed pinch. Verified controls, motion settings, fallback and device-loss recovery.
<!-- SECTION:FINAL_SUMMARY:END -->
