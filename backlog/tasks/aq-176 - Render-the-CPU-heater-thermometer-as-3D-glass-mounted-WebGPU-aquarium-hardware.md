---
id: AQ-176
title: Render the CPU heater thermometer as 3D glass-mounted WebGPU aquarium hardware
status: In Progress
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-26 22:38'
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
- [ ] #1 On WebGPU in authenticated private sessions (when placement is not `Hidden`), render CPU temperature as a compact 3D submerged glass-mounted reef heater-thermometer with an inset high-contrast digital readout, subtle warm-state thermostat pilot glow, and hover/tap brightening.
- [x] #2 Preserve existing placement options (`Front glass`, `Side glass`, `Hidden`), sensor selection, honest stale/unavailable states, accessible screen-reader live text, and strict private-only auth gating (`AQ-158`/`AQ-166`).
- [x] #3 Keep fish navigation clear of the heater mesh, prevent fish labels from overlapping the readout, and retain the unchanged 2D `AquariumThermometer` overlay on the WebGL fallback.
- [ ] #4 Add unit tests covering heater display states and auth gating, and verify live on WebGPU and WebGL at `1440x900` and `402x874`.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Create src/rendering/scene/wall-heater.ts with wallHeaterDisplay() thermal/status resolver and createWallHeater() 3D Fluval E-Series/Hygger-inspired submerged titanium reef heater-thermometer (slotted matte-black fish guard over brushed titanium core, waterproof top cable boot, twin black rubber suction-cup brackets, recessed OLED/LCD CanvasTexture readout, subtle thermal pilot LED + radial halo, hit()/inspect() brightening, front/side/hidden placements clear of left Acropora, labelObstacle() screen projection, and obstacle()/intersectsCapsule() navigation collision volume).
2. Wire createWallHeater into src/rendering/scene/aquarium.ts on WebGPU only (setWallHeater on AquariumController, resize layout sync, probe exclusion, hover/tap brightening without intercepting fish clicks or camera pan, label deconfliction via __ui_chrome_heater, fish AABB + mesh-navigation obstacle avoidance + live relocation guard, and clean disposal).
3. Update src/components/AquariumThermometer.tsx (inScene mode preserving accessible .sr-only live status while hiding 2D DOM/SVG) and src/components/AquariumScene.tsx (sync setWallHeater when WebGPU is ready, keep unchanged 2D AquariumThermometer on WebGL fallback and private-only auth gating).
4. Add unit tests in src/rendering/scene/wall-heater.test.ts and extend src/components/AquariumScene.test.tsx, src/components/AquariumScene.webgpu.test.tsx, and src/rendering/scene/aquarium-lifecycle.test.ts; verify with npm run typecheck, npm test, and npm run build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented 3D WebGPU submerged glass-mounted reef heater-thermometer (Fluval E-Series / Hygger titanium style) in src/rendering/scene/wall-heater.ts and wired into aquarium.ts, AquariumScene.tsx, and AquariumThermometer.tsx.
- Geometry/Visuals: brushed titanium heating element inside slotted matte-black protective fish-guard sleeve, waterproof top power-cable boot, twin black rubber suction-cup brackets, recessed OLED/LCD CanvasTexture readout (temperature digits + compact sensor label + honest STALE/UNAVAILABLE badges), and forehead thermostat pilot LED + soft radial glow (cool cyan-emerald <55C, warm amber 55-75C, hot coral-red >=75C, muted amber stale, dim slate unavailable; never fabricates values).
- Placements & Framing: supports 'front' (upper-left rear glass flush mount clear of left Acropora), 'side' (angled cleanly along left glass pane), and 'hidden' (removes mesh/hit/obstacles).
- Interaction & Clearance: hover/tap brightening via hit()+inspect() matching wall-pump.ts without intercepting fish links or camera panning; registers __ui_chrome_heater in label deconfliction; exposes padded wall-heater obstacle to AABB obstacles, wraps mesh-navigation queryCapsule/queryCapsuleForSpecies dynamically, and relocates any intersecting fish on live placement toggle.
- Fallback & Auth: hides flat 2D AquariumThermometer DOM/SVG only when WebGPU renders the 3D heater while preserving .sr-only accessible live status; retains unchanged 2D overlay on WebGL fallback and strict private-only auth gating.
- Verification: npm run typecheck (22 scripts), 6 targeted suites (151/151 tests including 9 new wall-heater tests, WebGPU fallback/sr-only tests, and aquarium-lifecycle WebGPU tests), full 136-file Vitest suite (127/136 passed under --maxWorkers=3 + remaining 9/9 heavy GLB files passed 133/133 serially under --maxWorkers=1 = 136/136 files / 1,489 tests passing), and npm run build all passed. Left AQ-176 In Progress with AC #1 and AC #4 open for Root live WebGPU/WebGL browser review at 1440x900 and 402x874.
<!-- SECTION:NOTES:END -->
