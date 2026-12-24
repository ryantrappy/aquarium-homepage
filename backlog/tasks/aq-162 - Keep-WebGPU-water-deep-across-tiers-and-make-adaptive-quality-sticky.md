---
id: AQ-162
title: Keep WebGPU water deep across tiers and make adaptive quality sticky
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-24 15:14'
updated_date: '2026-12-24 16:02'
labels:
  - bug
  - webgpu
  - performance
dependencies: []
priority: medium
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When frame times hover near 51-60 FPS, AdaptiveQualityController bounces between high and balanced/low on a 5 s cooldown. High-tier raymarched light shafts add an unmasked 0.58 off-panel scatter floor across the water column, visibly lightening the midnight-navy flanks into hazy gray-teal compared to balanced/low. Users see the tank repeatedly swap between a lighter and darker look.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 WebGPU reefShafts produces zero off-panel washout (panel == 0) and uses the deep oceanic aqua tint across high and max, keeping flank water deep midnight-navy across high, balanced, and low.
- [x] #2 AdaptiveQualityController enforces a 30 s sticky step-up hold with oscillation backoff (30 s -> 60 s -> 120 s) that resets after holding a stepped-up tier stably for 30 s, while preserving responsive overload step-down (5 s cooldown) and unchanged FRAME_TIME_BUDGET thresholds.
- [x] #3 Unit, lifecycle, typecheck, production build, and live 1440x900 2x Chrome WebGPU checks pass with 0 console errors and WebGL fallback unchanged.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Gate WebGPU reefShafts strictly by LED panel footprint and deepen shaft tint/alpha in webgpu-lighting.ts with pure helper tests in webgpu-shafts.test.ts. 2. Add 30 s sticky step-up hold and 60 s / 120 s oscillation backoff to AdaptiveQualityController in runtime-quality.ts without touching FRAME_TIME_BUDGET thresholds. 3. Update runtime-quality.test.ts, aquarium-lifecycle.test.ts, docs/rendering.md, and agent_scratch.md. 4. Verify typecheck, full tests, build, git diff --check, backlog doctor, and live 1440x900 2x Chrome WebGPU captures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified npm run typecheck (22 scripts), npm test (133/133 files, 1,430/1,430 tests), npm run build, git diff --check, backlog doctor, and live 1440x900 2x Chrome WebGPU (max/high raymarch, standard/high raymarch, standard/low reduced, Pause/resume, 0 console errors/warnings). Pixel flank RGB dropped from (0.088-0.095, 0.212-0.221, 0.289-0.298) to (0.005-0.012, 0.068-0.123, 0.140-0.202) on max/high and (0.002-0.004, 0.041-0.050, 0.104-0.121) on std/high and std/low; WebGL shaders untouched.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Eliminated the WebGPU high-tier light-shaft off-panel washout by gating reefShafts strictly to LED panel footprints with a deeper oceanic aqua tint/alpha, and made AdaptiveQualityController step-ups sticky (30 s hold with 60 s -> 120 s oscillation backoff and stability reset, keeping 5 s step-down cooldown and FRAME_TIME_BUDGET thresholds unchanged). Verified with typecheck, 1,430 passing tests, production build, and live 1440x900 2x Chrome WebGPU checks.
<!-- SECTION:FINAL_SUMMARY:END -->
