---
id: AQ-177
title: Render the disk top-off reservoir as a 3D WebGPU glass water-level gauge
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:27'
labels:
  - webgpu
  - telemetry
  - ui
dependencies: []
documentation:
  - docs/requirements.md
  - docs/external-sharing.md
priority: medium
type: enhancement
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Like the CPU thermometer, the disk capacity top-off reservoir (`DiskReservoir.tsx`) is still a 2D HTML overlay while the network pump is now physical 3D WebGPU hardware (`AQ-165`). Rendering an in-tank 3D acrylic auto-top-off (ATO) sight column with a real fluid meniscus level completes the unified 3D hardware telemetry set.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On WebGPU in authenticated private sessions (when scope is not `Hidden`), render remaining disk space as a slim 3D vertical acrylic ATO sight-glass along an interior tank edge with internal fluid height matching the measured weighted free-space percentage and subtle meniscus shading.
- [x] #2 Brighten or reveal the selected disk scope label, free percentage, and free/total byte readout on hover or tap, while honestly showing stale or unavailable states without substituting fake fluid levels.
- [x] #3 Preserve strict private-session-only gating (`AQ-166`), disk scope switching (`All configured disks`, single disk, `Hidden`), screen-reader accessibility, and the unchanged 2D `DiskReservoir` fallback on WebGL.
- [x] #4 Add unit tests for fluid-height mapping, degraded/hidden states, and auth gating, and verify live on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented 3D WebGPU acrylic ATO sight-column disk capacity gauge (wall-reservoir.ts) mounted flush inside the lower-left glass clear of zoom controls and thermometer, with accurate RODI fluid level, concave luminous meniscus, etched graduation ticks, and recessed OLED readout matching wall-pump.ts PBR aesthetics. During live Chrome WebGPU review caught and fixed a Z-offset occlusion where the rubber backing box overlapped the recessed OLED face, then verified crisp 64.2% free live fluid + meniscus, honest empty Unavailable state, private auth gating, unchanged 2D WebGL fallback, typecheck, full Vitest suite (136/136 files, 1,490/1,490 tests + post-fix 88/88 targeted), and production build at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
