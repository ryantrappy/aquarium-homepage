---
id: AQ-182
title: >-
  Profile and optimize WebGPU frame times toward sustained 60 fps on Standard
  and Max
status: Done
assignee:
  - '@gemini'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 14:24'
labels:
  - webgpu
  - performance
dependencies: []
documentation:
  - docs/photorealism-budgets.md
  - docs/rendering.md
  - AGENT_TASKS.md
priority: high
type: enhancement
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`AGENT_TASKS.md` notes sustained 60 fps (`<= 16.7 ms` median frame interval) on Apple Silicon laptops as an open performance goal across Standard and Max WebGPU builds, yet no active Backlog task tracks end-to-end WebGPU pass profiling and GPU cost reduction after the recent coral, fin-ray, bloom, and powerhead additions.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Capture reproducible baseline and post-optimization WebGPU per-pass timings (`__AQUARIUM_PERF__` and browser frame intervals) at `1440x900` (2x DPR) on both Standard (`/`) and Max (`/?reefQuality=max`) with default 5-fish and stocked 14+ fish tanks.
- [x] #2 Reduce measurable WebGPU GPU/CPU frame cost (such as static draw batching/culling, volumetric shaft and bloom pass tuning, and fish fin/skinning shader cost) while preserving visual parity on matched before/after captures.
- [x] #3 Preserve sticky adaptive quality (`AQ-162`), stable WebGPU shadows (`AQ-153`), and the unchanged WebGL compatibility fallback.
- [x] #4 Publish before/after benchmark and visual-parity evidence under `docs/asset-evidence/`, and pass all tests, typecheck, and production build.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Profiled WebGPU per-pass timings and browser frame intervals at 1440x900 (2x DPR) on Standard and Max across default 5-fish and stocked 14-service (20-inhabitant) tanks with opt-in ?perf=1 production telemetry. Activated dead overview-webgpu.json culling on WebGPU's HDR target (-668,129 hidden triangles/frame on Max), eliminated ~1.9M redundant VSMShadowMap receiveShadow micro-polyp shadow-pass triangles and matched the ~9.1 cm WebGPU VSM penumbra at 1024x1024/r7.5/8-tap (6x lower blur bandwidth, 16-frame Max cadence, AQ-153 & WebGL untouched), disabled redundant 4x MSAA on Retina WebGPU displays, capped HDR bloom mip0 at <=720px (-75% bloom pixels on Max), added panel/fade early-skip + 14-step Bayer shafts, textureLoad open-water early-out in depth optics, single-fetch 3D visibility + mono caustics, rock stoneNoise distance guard, compact secondary zoanthid rock clones (-128,895 tris), static scene-graph matrix freezing, and hot-loop/DOM-read/label-obstacle deduplication. Verified visual parity at 1440x900 and 402x874 (0 console errors), controlled A/B gains (Max 5-fish median 33.3->16.7 ms, 7.2%->73.3% @ 60fps; Max 14+ stocked 0%->36.1% @ 60fps; Standard 5-fish preserved at Balanced instead of Low), and 159/159 Vitest files (1,682 tests) + typecheck + production build.
<!-- SECTION:FINAL_SUMMARY:END -->
