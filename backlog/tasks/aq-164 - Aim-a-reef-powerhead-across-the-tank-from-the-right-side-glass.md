---
id: AQ-164
title: Aim a reef powerhead across the tank from the right side glass
status: Done
assignee:
  - '@root'
created_date: '2026-12-25 23:39'
updated_date: '2026-12-25 23:44'
labels: []
dependencies: []
references:
  - 'https://tunze.com/Turbelle-nanostream-6025/6025.000'
  - 'https://ecotechmarine.com/wp-content/uploads/2017/09/MP40_QD_QSG.pdf'
documentation:
  - AGENT_TASKS.md
  - docs/network-traffic-source.md
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The rear mounting in AQ-163 reads as a front-facing filter. The user wants a side-mounted circulation powerhead based on real reef equipment.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A compact slotted propeller housing mounts to the right side pane and discharges into open water toward the left, including after camera changes.
- [x] #2 Remove the hanging controller from the underwater silhouette and preserve access to network rates, state, flow and motion settings.
- [x] #3 Check WebGPU at the two project sizes, regression tests and WebGL fallback.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Use Tunze Nanostream and EcoTech VorTech references for a compact wet-side cage, propeller and magnetic mount. 2. Seat the mount on the right pane in the overview and direct independent flow along the lateral axis. 3. Show the 3D rate readout on hover or tap, retaining Settings, accessible text and the original WebGL fallback. 4. Verify glass contact, direction, camera motion, inspection and both project viewports.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root compared the side profile with the Tunze and EcoTech references. The initial framing cut the magnet at the viewport edge. Reframed the pane at the nearest edge of the magnet. Unit tests verify right-glass contact, unchanged left edge, restoration, zoom, independent traffic and lateral displacement of the discharge.

Root verified the complete mount, hover at 1440×900 and tap plus dismissal at 402×874, zoom/reset, motion settings, stale, unavailable, Hidden and WebGL on the local production build in Chrome. Telemetry was supplied by test fixtures. Typecheck, build, 134 test files (1,435 tests) and diff checks passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The WebGPU powerhead is fixed to the right side glass with a slotted basket, three-bladed propeller and leftward discharge. The numerical readout appears on inspection. Verified the new geometry, interactions, and original WebGL fallback.
<!-- SECTION:FINAL_SUMMARY:END -->
