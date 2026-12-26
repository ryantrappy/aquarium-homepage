---
id: AQ-177
title: Render the disk top-off reservoir as a 3D WebGPU glass water-level gauge
status: In Progress
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-26 22:36'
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
- [ ] #4 Add unit tests for fluid-height mapping, degraded/hidden states, and auth gating, and verify live on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add pure disk-reservoir display and fill-ratio helpers to src/lib/disk-reservoir.ts enforcing AQ-166 private gating, :hidden suppression, and honest empty/stale states.
2. Build src/rendering/scene/wall-reservoir.ts (createWallReservoir) rendering a slim 3D clear-acrylic vertical ATO sight-glass with matte-graphite end-caps, flush interior glass brackets, 25/50/75/100% etched ticks, translucent RODI water column + concave silver-cyan meniscus, and recessed backlit CanvasTexture readout plate that brightens on hover/tap.
3. Integrate createWallReservoir into src/rendering/scene/aquarium.ts (WebGPU-only lifecycle, layout, probe exclusions, caption obstacle avoidance, non-blocking hover/tap inspection, disposal) and wire DiskReservoir inScene handoff through AquariumScene.tsx and src/routes/index.tsx so WebGL preserves the unchanged 2D overlay while WebGPU keeps .sr-only accessibility text.
4. Add comprehensive unit tests in wall-reservoir.test.ts, DiskReservoir.test.tsx, AquariumScene.webgpu.test.tsx, and aquarium-lifecycle.test.ts, then verify typecheck, tests, and production build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented 3D WebGPU acrylic ATO water-level gauge (src/rendering/scene/wall-reservoir.ts) mounted flush along the lower-left interior front glass edge, strictly above bottom-left zoom controls, below top-left thermometer/heater, and clear of left live rock and torch coral. Shared pure fill-ratio and auth/scope gating logic in src/lib/disk-reservoir.ts; wired WebGPU-only lifecycle, caption HUD obstacle registration, non-blocking hover/tap inspection, and disposal in src/rendering/scene/aquarium.ts; preserved .sr-only accessibility text on WebGPU and unchanged 2D DiskReservoir overlay on WebGL fallback via AquariumScene.tsx and src/routes/index.tsx. Verification in worktree: npm run typecheck passed (22 scripts checked), npm test -- --maxWorkers=3 passed (136/136 files, 1,490/1,490 tests), npm run build passed, git diff --check clean. AC #4 live Chrome WebGPU visual verification at 1440x900 and 402x874 left unchecked for Root review.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @Sol
created: 2026-12-26 22:36
---
Ready for Root review and live Chrome WebGPU visual verification at 1440x900 and 402x874.
---
<!-- COMMENTS:END -->
