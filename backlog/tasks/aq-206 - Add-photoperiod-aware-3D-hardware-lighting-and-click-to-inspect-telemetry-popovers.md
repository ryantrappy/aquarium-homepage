---
id: AQ-206
title: >-
  Add photoperiod-aware 3D hardware lighting and click-to-inspect telemetry
  popovers
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:08'
labels:
  - webgpu
  - telemetry
  - ui
  - lighting
dependencies: []
documentation:
  - docs/requirements.md
  - docs/rendering.md
priority: medium
type: enhancement
ordinal: 45000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The 3D titanium heater (AQ-176), 3D acrylic ATO sight gauge (AQ-177), and rear powerhead (AQ-172) look cohesive in Daylight, but can be further refined across Sunset and Actinic Night lighting and made interactively inspectable on click/tap without cluttering the tank HUD.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Adapt 3D heater, ATO gauge, and powerhead OLED display luminance/contrast cleanly across Daylight, Sunset, and Actinic Night photoperiods, including a subtle warm amber heater-coil glow at night when CPU temperature rises
- [ ] #2 Allow clicking or tapping any visible 3D hardware piece to open a compact aquarium-styled read-only inspection popover displaying exact configured sensor/disk/interface details and a direct Settings shortcut (never inventing live readings or adding service health monitoring)
- [ ] #3 Keep keyboard accessibility, Escape dismissal, Pause/Zen compatibility, and WebGL fallback intact
- [ ] #4 Add unit tests and verify across Daylight and Actinic Night at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->
