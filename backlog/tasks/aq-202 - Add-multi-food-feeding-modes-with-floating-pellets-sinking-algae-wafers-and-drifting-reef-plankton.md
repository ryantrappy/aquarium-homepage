---
id: AQ-202
title: >-
  Add multi-food feeding modes with floating pellets, sinking algae wafers, and
  drifting reef plankton
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:07'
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
- [ ] #1 Support three $0 procedural food types (floating pellets, sinking algae wafers, and a fine drifting plankton cloud) selectable from a compact Feed control option or cycle without cluttering the main tank HUD
- [ ] #2 Drive species-appropriate feeding attraction: mid-water swimmers target pellets, herbivores and benthic crabs converge on sinking wafers, and planktivores/garden eels stretch into and dart through drifting plankton
- [ ] #3 Keep keyboard shortcut F working immediately, freeze particle motion during Pause, and respect reduced motion
- [ ] #4 Add unit tests for food physics and species preferences and verify visually at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->
