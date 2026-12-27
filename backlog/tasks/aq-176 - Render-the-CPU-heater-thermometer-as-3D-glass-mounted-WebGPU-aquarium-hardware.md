---
id: AQ-176
title: Render the CPU heater thermometer as 3D glass-mounted WebGPU aquarium hardware
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:35'
labels:
  - webgpu
  - telemetry
  - ui
dependencies: []
documentation:
  - docs/requirements.md
  - docs/external-sharing.md
  - docs/asset-evidence/aq15/root-review-20261114/README.md
priority: medium
type: enhancement
ordinal: 17000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`AQ-165` turned network traffic into a physical 3D rear-glass WebGPU reef powerhead, whereas the CPU temperature indicator (`AquariumThermometer.tsx`) remains a flat 2D DOM/SVG overlay pasted on the viewport corner. Rendering a submersible 3D quartz/titanium heater-thermometer with an inset digital readout unifies the physical aquarium hardware aesthetic on WebGPU.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On WebGPU in authenticated private sessions (when placement is not `Hidden`), render CPU temperature as a compact 3D submerged glass-mounted reef heater-thermometer with an inset high-contrast digital readout, subtle warm-state thermostat pilot glow, and hover/tap brightening.
- [x] #2 Preserve existing placement options (`Front glass`, `Side glass`, `Hidden`), sensor selection, honest stale/unavailable states, accessible screen-reader live text, and strict private-only auth gating (`AQ-158`/`AQ-166`).
- [x] #3 Keep fish navigation clear of the heater mesh, prevent fish labels from overlapping the readout, and retain the unchanged 2D `AquariumThermometer` overlay on the WebGL fallback.
- [x] #4 Add unit tests covering heater display states and auth gating, and verify live on WebGPU and WebGL at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented 3D glass-mounted WebGPU submerged titanium aquarium heater-thermometer (wall-heater.ts) with brushed titanium heating core, slotted matte-black protective fish-guard cage, twin rubber suction cups, waterproof top cord boot, forehead thermostat pilot LED, recessed digital OLED readout, and fish navigation/label clearance matching wall-pump.ts PBR aesthetics. During live Chrome WebGPU review caught and fixed a 2mm Z-offset occlusion where the controller head face sat in front of the recessed OLED plane, then verified crisp 47.5C OLED readability on 1440x900 and 402x874 alongside preserved private auth gating, .sr-only live status, and unchanged 2D WebGL fallback. Verified with typecheck, full Vitest suite (136/136 files, 1,489/1,489 tests + post-fix 83/83 targeted), and production build.
<!-- SECTION:FINAL_SUMMARY:END -->
