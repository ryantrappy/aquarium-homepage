---
id: AQ-181
title: Add opt-in procedural Web Audio ambient reef soundscape
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:20'
labels:
  - audio
  - ux
  - accessibility
dependencies: []
documentation:
  - docs/requirements.md
  - docs/design-principles.md
priority: low
type: feature
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Gentle circulation hum, water surface shimmer, and soft bubble pops are central to the relaxing presence of a real reef tank, yet the homepage is currently silent. Procedural Web Audio synthesis adds optional acoustic immersion at `$0` asset cost and zero extra media bundle weight while respecting browser autoplay norms.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep audio strictly off by default and never instantiate or resume an `AudioContext` until the user opts in via a compact mute/sound control or Settings volume slider (preference persisted locally).
- [x] #2 Synthesize all sound layers procedurally with Web Audio (soft filtration hum, subtle surface trickle, occasional bubble pops, and light acoustic cues for food drops and fish startles) using zero external audio assets.
- [x] #3 Smoothly fade audio to silence when Pause is active, when the tab becomes hidden (`visibilitychange`), or when `prefers-reduced-motion` pauses motion, and cleanly dispose audio nodes on unmount.
- [x] #4 Add unit tests for gain ramping, pause/hidden suspension, and missing-`AudioContext` fallback, and verify in Chrome at `1440x900` and `402x874` with zero console warnings.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented opt-in procedural Web Audio ambient reef soundscape (soft filtration hum, surface shimmer, occasional bubble pops, and light feed/startle cues) with zero external audio files. Audio stays strictly off by default with zero AudioContext instantiation until explicit opt-in via the compact toolbar toggle or Settings volume slider, fades smoothly to silence on Pause, hidden tabs, or prefers-reduced-motion, and disables gracefully when Web Audio API is absent. Verified with typecheck, full Vitest suite (135/135 files, 1,447/1,447 tests), production build, and live Chrome WebGPU Max at 1440x900 and 402x874 with zero console warnings.
<!-- SECTION:FINAL_SUMMARY:END -->
