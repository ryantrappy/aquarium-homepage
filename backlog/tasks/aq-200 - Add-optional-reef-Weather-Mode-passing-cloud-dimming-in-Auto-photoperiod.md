---
id: AQ-200
title: Add optional reef Weather Mode passing-cloud dimming in Auto photoperiod
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:07'
updated_date: '2026-12-29 00:54'
labels:
  - webgpu
  - lighting
  - photoperiod
dependencies: []
documentation:
  - docs/rendering.md
priority: low
type: feature
ordinal: 39000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
High-end reef LED fixtures include an optional weather mode that gently sweeps soft cloud shadows across the tank during daytime. Adding an opt-in, subtle passing-cloud modulation inside Auto photoperiod enriches long ambient viewing sessions without startling or distracting the user.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add an opt-in Weather Mode (passing clouds) setting stored locally and active during daytime Auto photoperiod on WebGPU
- [x] #2 Modulate overhead LED light shafts, direct key-light intensity, and caustic brightness smoothly across slow passing cloud envelopes without strobing or harsh dark drops
- [x] #3 Freeze cloud progression during Pause, disable motion under reduced motion, and keep Daylight/Sunset/Actinic Night manual presets unaffected
- [x] #4 Add unit tests for cloud envelope determinism and verify live in WebGPU Max at 1440x900 and 402x874
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add localStorage and query-override helpers for opt-in Weather Mode in lighting-settings.ts. 2. Implement pure-TS deterministic C2-continuous weather-clouds.ts controller with spatial cloud sweep, daytime Auto photoperiod gate, Pause freeze, and reduced-motion disable. 3. Wire weather cloud modulation into webgpu-photoperiod.ts, webgpu-lighting.ts, webgpu-water.ts, webgpu-caustics.ts, webgpu.ts, and aquarium.ts (WebGPU-only, zero WebGL change). 4. Add accessible Weather Mode switch toggle to ServiceManager lighting settings and wire through index.tsx and AquariumScene.tsx. 5. Add deterministic unit tests and verify live Before/After in WebGPU Max at 1440x900 and 402x874 plus WebGL fallback.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified live on Chromium WebGPU Max (1440x900 and 402x874, 2x DPR) in midday Auto photoperiod (clear sky vs passing cloud shadow peak), Settings modal switch toggle, Pause freeze, reduced-motion disable, manual presets untouched, and WebGL fallback with 0 console errors. Iterated cloud contrast after initial render pass by adding sky-facing spatial shadow modulation in webgpu-caustics.ts and deeper shaft/caustic spatial floors. Evidence committed under docs/asset-evidence/aq200/. Passing typecheck, 6 Vitest suites (205/205), and build.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added opt-in Weather Mode (passing clouds) for daytime Auto photoperiod on WebGPU: pure-TS C2-continuous weather-clouds.ts controller, spatial sweeping cloud attenuation across WebGPU volumetric/plane shafts, caustics, and key light, accessible native switch toggle in Settings, Pause freeze, reduced-motion disable, and WebGL parity. Verified with 205/205 Vitest tests, typecheck, build, and live Before/After captures at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
