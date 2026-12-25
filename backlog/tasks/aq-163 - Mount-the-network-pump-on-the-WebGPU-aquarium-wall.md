---
id: AQ-163
title: Mount the network pump on the WebGPU aquarium wall
status: Done
assignee:
  - '@root'
created_date: '2026-12-25 23:23'
updated_date: '2026-12-25 23:31'
labels: []
dependencies: []
documentation:
  - AGENT_TASKS.md
  - docs/network-traffic-source.md
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The fixed network indicator floats over the aquarium when the view moves. The user wants the pump to belong to the tank.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Pump and readout sit on the wall in world space and respond to camera changes and depth.
- [x] #2 Preserve real traffic, visibility, accessibility, Pause and reduced motion, with the thermometer and WebGL fallback unchanged.
- [x] #3 Verify regression tests and inspect both project sizes in WebGPU.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Share visibility, measurement and status logic between the accessible pump and the scene. 2. Attach a depth-tested wavemaker, traffic display and flow cues to the rear glass in WebGPU using the existing simulation clock. Keep the SVG on WebGL. 3. Inspect zoom, settings, motion states and both viewport sizes with local fixtures, then run automated checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review with local fixtures found the original lower readout behind coral and a cable fitting slightly behind the glass. Raised the mount, moved the fitting forward and reserved the projected housing for fish captions. Chrome verified depth, zoom, stale and unavailable states, Paused, reduced motion, Hidden and the original WebGL SVG.

Root verified the final rear contact and fish clearance tests, caption avoidance, mobile portrait rotation, camera zoom and depth occlusion at 1440×900 and 402×874 in Chrome WebGPU Max. All 134 test files passed (1,434 tests), typecheck, production build and git diff --check passed. The preview uses local network fixtures.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Mounted the WebGPU circulation pump and live rate display on the rear glass. Shared telemetry, visibility and motion rules with the accessible readout and WebGL fallback. Verified the result in Chrome and with the full automated suite.
<!-- SECTION:FINAL_SUMMARY:END -->
