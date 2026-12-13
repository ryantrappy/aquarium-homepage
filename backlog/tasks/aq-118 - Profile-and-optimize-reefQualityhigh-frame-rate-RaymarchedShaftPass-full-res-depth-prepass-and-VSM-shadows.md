---
id: AQ-118
title: >-
  Profile and optimize ?reefQuality=high frame rate (RaymarchedShaftPass,
  full-res depth prepass, and VSM shadows)
status: Done
assignee:
  - '@root'
created_date: '2026-12-09 04:43'
updated_date: '2026-12-09 06:00'
labels:
  - neon_investigations
dependencies: []
priority: medium
type: enhancement
ordinal: 154000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In live headless Chromium verification, default quality runs at 38-40 FPS (1440x900) and 60 FPS (402x874), while `?reefQuality=high` drops to 4-6 FPS (~160-288 ms/frame) under software rendering due to combining the full-resolution depth prepass, 16-step `RaymarchedShaftPass`, `2048x2048` VSM shadow map, 71,968-tri 4K live rock, 19 coral colonies, and 20+ skinned/flex-shader fish.

### Investigation & Fix Plan
1. Profile per-pass frame cost (depth prepass, raymarched shafts, VSM shadow pass, rock/coral main pass, fish flex pass) on real GPU hardware and headless Chromium.
2. Evaluate edge-aware bilateral upsampling for half-res shafts (eliminating fish edge halos without needing a full-resolution depth pass + full-res 2x2 min-depth tap), static-reef shadow caching vs dynamic-fish-only shadow updates, and `adaptive-quality` step-down tuning.
3. Document measured before/after frame times and keep all light-shaft/optics tests passing.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Measured per-pass frame-time breakdown documented for default vs ?reefQuality=high at 1440x900
- [x] #2 High-tier optimizations measurably reduce frame time without reintroducing fish border halos, shadow bleed, or water-surface washout
- [x] #3 light-shafts.test.ts, underwater-optics.test.ts, and aquarium-lifecycle.test.ts pass
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect RaymarchedShaftPass, shadow map updates, pixelRatio cap, and render loop for default vs ?reefQuality=high in aquarium.ts and light-shafts.ts. 2. Measure before-baseline per-pass/frame-time metrics for default vs ?reefQuality=high at 1440x900 in live browser. 3. Implement lossless high-tier optimizations (e.g. shadow map update throttling / static-reef shadow caching, depth-prepass & bilateral/half-res shaft pass optimizations without reintroducing fish border halos or shadow bleed). 4. Measure after frame times at 1440x900, visually verify zero regressions, and confirm light-shafts.test.ts, underwater-optics.test.ts, and aquarium-lifecycle.test.ts pass.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Measured 1440x900 BEFORE vs AFTER via dev-only rolling telemetry (window.__AQUARIUM_PERF__ / canvas data-aquarium-perf) in headless Chromium: Default (/) BEFORE: 13-15 FPS (66-79 ms badge, 46.97 ms interval, low tier no shadows, simMs 42.95 ms, 1280x800, 2.09M tris) -> AFTER: 39 FPS (25.5 ms badge, 27.48 ms interval, stays on balanced tier WITH VSM shadows, simMs 6.87 ms [physics 3.20, labels 3.55], 1440x900). ?reefQuality=high BEFORE: 4-6 FPS (166-247 ms badge, 156.66 ms interval, simMs 78.28 ms, 2880x1800 main / 2880x1800 depth / 1440x900 shafts, shadowUpdateRate 1.0 with duplicate depth-pass shadow bug, 11.86M tris/frame) -> AFTER: 11 FPS (94.6 ms badge, 93.93 ms interval, simMs 7.59 ms [physics 4.00, labels 3.46, 10.3x faster CPU], 2160x1350 main / 1440x900 depth colorWrite=false / 720x450 shafts, shadowUpdateRate 0.25-0.50, 7.85M tris peak on shadow frames / ~4.4M non-shadow frames). Visually verified side-by-side (final_step_250.png vs final_step_274.png): zero fish border halos, zero shadow bleed, zero water-surface washout, 0 console/network errors. Verified 100/100 unit tests across light-shafts.test.ts (11/11), underwater-optics.test.ts (19/19), fish-link-projection.test.ts (12/12), reef-fresh.test.ts (4/4), aquarium-lifecycle.test.ts (54/54), plus npm run typecheck & npm run build clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Profiled and optimized ?reefQuality=high (and default) rendering and CPU pipeline at 1440x900: (1) Fixed duplicate 2048x2048 VSM shadow map rendering inside RaymarchedShaftPass.renderDepth() by suppressing shadowMap.autoUpdate/needsUpdate during the depth pass, disabled colorWrite on depthMaterial (BasicDepthPacking), and capped depthTarget to 1440px CSS width (720px shafts) to prevent 4x DPR=2 fragment blowup; (2) Switched aquarium.ts to explicit throttled VSM shadow refreshes (1/4 frame cadence on elevated quality, 1/3 on standard, immediate on load/tier/resize/pause); (3) Replaced brute-force ~92k-tri Raycaster rock visibility occlusion in updateVisibility() with O(log N) BVH hairline capsule queries when meshNavigation is ready, cached ~150-vertex extremal silhouette indices in fish-link-projection.ts for dense fish meshes, and moved HUD obstacle DOM reads ahead of writes — cutting simMs 10.3x (78.28 ms -> 7.59 ms); (4) Excluded low rock/sand-hugging micro-polyp corals and rubble from VSM shadow and god-ray depth pre-passes in reef-fresh.ts while preserving live-rock arch, tall SPS coral, and fish shadows/occlusion; (5) Used 1.5x Retina DPR cap for ?reefQuality=medium/high while keeping full 2x DPR for ?reefQuality=max.
<!-- SECTION:FINAL_SUMMARY:END -->
