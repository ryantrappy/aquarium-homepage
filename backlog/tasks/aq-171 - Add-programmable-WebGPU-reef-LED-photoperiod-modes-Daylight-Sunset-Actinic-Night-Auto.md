---
id: AQ-171
title: >-
  Add programmable WebGPU reef LED photoperiod modes (Daylight, Sunset, Actinic
  Night, Auto)
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 02:47'
labels:
  - webgpu
  - lighting
  - ui
dependencies: []
documentation:
  - docs/rendering.md
  - docs/photorealism-reference.md
  - docs/requirements.md
priority: high
type: feature
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Real reef tanks run programmable LED lighting schedules from crisp 15,000-18,000 K daylight through warm-blue dusk into deep royal-blue actinic night light that reveals vivid coral fluorescence. Currently the tank stays fixed at one static midday spectrum 24/7, missing a signature visual dimension of a living reef aquarium across the day.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add a persisted lighting mode control in Settings supporting `Daylight` (preserving current default appearance), `Sunset`, `Actinic Night`, and `Auto (local time)` without adding persistent chrome to the main tank view.
- [x] #2 On WebGPU, drive coherent overhead fixture color, volumetric light shaft tint/intensity, caustic brightness, water backdrop gradient, and coral/Tridacna fluorescence response across modes so corals glow naturally under royal-blue actinic light while keeping fish and labels legible.
- [x] #3 In `Auto (local time)` mode, interpolate smoothly across diurnal phases using pure unit-tested helpers and obey Pause and `prefers-reduced-motion`.
- [x] #4 Keep the WebGL fallback working and visually unchanged, and verify all lighting modes on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add pure SSR-safe photoperiod settings module (src/lib/lighting-settings.ts) with LightingMode ('daylight' | 'sunset' | 'actinic' | 'auto'), localStorage persistence, ?lighting= query override, smooth C1 diurnal interpolation (resolvePhotoperiodWeights), and damping helpers.
2. Add reactive TSL uniform photoperiod model (src/rendering/scene/webgpu-photoperiod.ts) with exact daylight identity matching origin/main, warm golden-amber dusk with sapphire shadows for sunset, and deep royal-blue 450nm night with post-fixture linear-HDR GFP/RFP biofluorescence for actinic.
3. Wire live reactive uniforms through webgpu-fixture.ts, webgpu-lighting.ts, webgpu-water.ts, webgpu-caustics.ts, webgpu-surfaces.ts, webgpu-coral-tissue.ts, webgpu-clam.ts, webgpu-terrace.ts, webgpu-anemone.ts, webgpu-acropora.ts, webgpu.ts, and aquarium.ts (strictly WebGPU-only; WebGL fallback untouched; zero shader recompilation; refresh water radiance probe on mode transitions; respect Pause and prefers-reduced-motion in Auto mode).
4. Expose setLightingMode on AquariumController, add an accessible <label> + native <select> control in ServiceManager.tsx with mode description, and wire hydration-safe persistence + ?lighting= override through src/routes/index.tsx and AquariumScene.tsx without adding main-view chrome.
5. Add unit tests for lighting-settings and WebGPU photoperiod math/uniforms, then verify typecheck, full Vitest suite, and production build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root integration plan 2026-12-26. Reconcile the PR with main at 1675b6c, review renderer compatibility and verify tests, types and build. Preserve existing art ownership.

Root reviewed PR 126 against main. Fixed the lighting jump on Pause mid-transition and added a lifecycle regression. The 1,516-test branch suite passed across runs. Typecheck and production build passed. All timed-out suites passed on isolated reruns. Combined PRs 112, 126 and 127 passed 139 targeted tests and a Chrome WebGPU check at 1440×900 and 402×874 with the original clownfish, retracted clam, Pause, Actinic and Resume.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added persisted WebGPU reef LED photoperiod modes (`Daylight`, `Sunset`, `Actinic Night`, `Auto (local time)`) via reactive TSL uniforms with zero shader recompilation, preserving exact daylight parity and an unchanged WebGL fallback. Iteratively tuned Sunset twilight water/sand warmth and Actinic GFP/RFP coral biofluorescence against real Wikimedia Commons fluorescent coral references, verified at `1440x900` and `402x874` with full test, typecheck, and build passes.
<!-- SECTION:FINAL_SUMMARY:END -->
