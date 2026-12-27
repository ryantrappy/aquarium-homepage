---
id: AQ-201
title: >-
  Add species-specific grazing and foraging micro-behaviors for trochus snail,
  hermit crab, and emerald crab
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:07'
labels:
  - invertebrates
  - behavior
  - animation
dependencies: []
documentation:
  - docs/fish-behavior-design.md
priority: medium
type: enhancement
ordinal: 40000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Scarlet skunk cleaner shrimp gained rich cleaning-station interactions in AQ-174, while the other three cleanup-crew invertebrates (Banded trochus snail, Scarlet reef hermit crab, and Emerald mithrax crab) still perform simpler path loops. Distinct grazing micro-behaviors will make the benthic reef crew feel equally alive.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Allow the Banded trochus snail to climb slowly along accessible glass walls or rock faces with shell-aligned surface orientation and steady grazing pauses
- [ ] #2 Add intermittent claw-picking algae grazing pauses on rock ledges for the Emerald mithrax crab and rubble-inspecting scurry/pause intervals for the Scarlet reef hermit crab
- [ ] #3 Preserve click picking, Follow-Cam tracking, Pause freeze, reduced motion, and rock/sand contact without floating or clipping
- [ ] #4 Add unit coverage for the new benthic state machines and verify live at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->
