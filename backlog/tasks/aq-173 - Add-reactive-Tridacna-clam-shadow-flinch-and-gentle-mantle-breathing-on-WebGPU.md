---
id: AQ-173
title: Add reactive Tridacna clam shadow-flinch and gentle mantle breathing on WebGPU
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 02:47'
labels:
  - webgpu
  - behavior
  - interaction
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: medium
type: enhancement
ordinal: 14000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Real *Tridacna maxima* clams sense passing shadows with photosensitive mantle ocelli and momentarily retract their ruffled mantle before slowly re-extending. Making the foreground right-front Tridacna clam react to overhead fish and direct taps transforms a static centerpiece into a living reef organism.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Animate gentle continuous mantle/siphon breathing on `coral_17_tridacna_clam_rightfront` in WebGPU and trigger a smooth protective flinch/retraction when a swimming fish passes closely overhead or when the user clicks/taps the clam (without intercepting fish links or camera drags).
- [x] #2 Recover smoothly back to full mantle extension with cooldown damping so continuous school traffic does not cause rapid strobing.
- [x] #3 Freeze clam motion identically during Pause and `prefers-reduced-motion`, preserve existing collision and occlusion behavior, and leave WebGL unchanged.
- [x] #4 Cover trigger proximity, cooldown, and recovery curves in unit tests and verify visually on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Implement pure TypeScript reactive clam state machine and overhead shadow-cone detector in src/rendering/scene/clam-reaction.ts (continuous ~0.22 Hz breathing phase, sun-slanted overhead fish cone check, fast 0.24 s protective flinch, 0.80 s hold, smooth 4.2 s C2 recovery, 4.2 s post-recovery shadow cooldown damping, direct tap trigger, exact Pause & prefers-reduced-motion freeze, and ?clamDemo=retracted|relaxed support).
2. Add WebGPU-only TSL vertex displacement (mantle breathing + inward/downward retraction + ventral-hinge partial shell valve closure) and cavity/lip-glow shading modulation via live uClamRetract/uClamBreathTime uniforms in src/rendering/scene/webgpu-clam.ts, webgpu-surfaces.ts, and webgpu.ts, leaving WebGL untouched.
3. Wire world-space clam bounds/mesh tracking, overhead fish proximity checks, low-priority pointer click detection, and controller/lookdev hooks in src/rendering/scene/aquarium.ts and src/components/AquariumScene.tsx without intercepting fish links, inspect cards, HUD buttons, feeding, or camera drags.
4. Add unit and integration tests (clam-reaction.test.ts, webgpu-clam.test.ts, AquariumScene.test.tsx, aquarium-lifecycle.test.ts) and verify typecheck, full test suite, and production build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root integration plan 2026-12-26. Reconcile the PR with main at 1675b6c, review renderer compatibility and verify tests, types and build. Preserve existing art ownership.

Root reviewed PR 127 against main. Isolated clam uniforms per surface library and kept the static shader entry point compatible with AQ-171. The 1,514-test branch suite passed across runs. Typecheck and production build passed. All timed-out suites passed on isolated reruns. Combined PRs 112, 126 and 127 passed 139 targeted tests and a Chrome WebGPU check at 1440×900 and 402×874 with the original clownfish, retracted clam, Pause, Actinic and Resume.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added WebGPU-only Tridacna clam continuous mantle breathing, overhead fish shadow-cone and direct-tap protective flinch retraction, cooldown-damped smooth recovery, and Pause/reduced-motion freeze while leaving the WebGL fallback unchanged. Verified against real *Tridacna maxima* reference photography at `1440x900` and `402x874` with full test, typecheck, and build passes.
<!-- SECTION:FINAL_SUMMARY:END -->
