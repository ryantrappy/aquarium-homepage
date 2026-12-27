---
id: AQ-194
title: >-
  Add species display behaviors for flasher wrasse fin flaring, tang dorsal
  displays, and grouper camouflage
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:04'
labels:
  - fish
  - behavior
  - webgpu
  - animation
dependencies: []
documentation:
  - docs/fish-behavior-design.md
  - docs/reef-fish-roster.md
priority: medium
type: feature
ordinal: 33000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reef fish communicate through posture and fin extension: McCosker's flasher wrasse flares its dorsal and anal fins during sunset cruising, tangs briefly raise dorsal spines when passing closely, and Flagtail groupers darken slightly against shadowed live rock. Adding subtle event-driven displays deepens naturalistic behavior.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Trigger brief dorsal/anal fin-flare displays on McCosker's flasher wrasse during Sunset photoperiod or open-water darts and on tangs during close proximity passes
- [ ] #2 Add subtle perch-proximity coloration modulation for the Flagtail grouper when resting near shadowed rock ledges on WebGPU
- [ ] #3 Freeze display animations cleanly during Pause and respect reduced motion while keeping collision bounds and click targets accurate
- [ ] #4 Add deterministic unit tests and verify live in WebGPU Max at 1440x900 and 402x874
<!-- AC:END -->
