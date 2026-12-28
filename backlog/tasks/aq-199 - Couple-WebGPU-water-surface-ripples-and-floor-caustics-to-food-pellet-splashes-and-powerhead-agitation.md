---
id: AQ-199
title: >-
  Couple WebGPU water-surface ripples and floor caustics to food pellet splashes
  and powerhead agitation
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-27 15:06'
updated_date: '2026-12-28 00:40'
labels:
  - webgpu
  - water
  - caustics
  - feeding
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: enhancement
ordinal: 38000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Dropping fish food and running a rear reef powerhead visibly disturb the waterline in a real tank. Injecting localized concentric surface ripple impulses on pellet entry and subtle high-frequency chop downstream of the AQ-172 powerhead makes the water surface and projected caustics feel physically connected to events in the tank.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Inject localized decaying concentric wave impulses into the WebGPU water surface shader wherever dropped food pellets hit the waterline
- [x] #2 Modulate surface chop intensity and floor caustic shimmer rate smoothly with the AQ-172 powerhead network-flow drive while staying calm at idle
- [x] #3 Freeze ripple evolution during Pause, dampen cleanly under reduced motion, and leave WebGL fallback unchanged
- [x] #4 Verify visually during Feed (F) and powerhead flow on WebGPU Max at 1440x900 and 402x874, plus unit tests, typecheck, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Emit a pellet entry event from the feeding controller at each clamped world X/Z and use the WebGPU surface shader for the splash. Preserve the existing WebGL feeding presentation.
2. Share a bounded live ripple field and a downstream chop field between the WebGPU surface and floor caustics. Integrate the flow-dependent caustic rate on the simulation clock so traffic changes preserve phase.
3. Cover entry localization, lifetimes, flow changes, Pause and reduced motion with targeted tests and typecheck. Hand off both target viewports and the production build to Root for review.

4. Retain the last active WebGPU phase for both shaft paths, shared caustics and fixture lights during paused telemetry redraws. Verify the first redraw and reduced motion through the scene lifecycle test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified 36 targeted unit and shader-generation tests across feeding, legacy optics, telemetry and the new disturbance field. The Three WGSL builder emitted the bounded live field for water vertices, water reflections and the floor caustic fragment shader. Three scene lifecycle tests passed, including the legacy translucent rings on WebGL, exact WebGPU pellet entry routing into the shared floor and ceiling field, smooth stale-flow relaxation, Pause retaining the current age and caustic phase, and reduced motion clearing active impulses and chop. npm run typecheck passed.

WebGPU overview pinches begin at world Z -2.15 m so pellet entry occurs on the visible ceiling. Root visual review pending at both required WebGPU Max sizes. Use Feed (F) or an upper-water click while running and watch the upper water band over the next 1.65 simulation seconds. Compare sustained fresh throughput against idle with matching camera and photoperiod, checking the rear outlet-facing chop and the sand caustic rate.

The first paused phone refresh shifted the lighting over the waterline by a mean 1.56 levels. Root retested the corrected production code at 1440×900 and 402×874 in Chrome WebGPU Max with idle and high network flow fixtures. Four paused telemetry redraws kept all 43,350 laptop and 12,640 phone waterline pixels identical. Feed, Pause, Resume, settling and reduced motion also passed on both public WebGPU and WebGL views. No warnings, errors or failed requests in the six runs. See docs/asset-evidence/aq199. All 1,695 tests in 162 files passed, along with typecheck and the production build.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 20:56
---
Root review for @Sol. The first production build succeeded, but tsc reported TS2339 in webgpu-water-disturbances.test.ts for WGSLNodeBuilder.build, vertexShader and fragmentShader. Please align the test with existing builder types and confirm npm run typecheck.
---

author: @Sol
created: 2026-12-27 20:57
---
Resolved TS2339 with a test-local type for the runtime WGSL builder members omitted by the installed Three declarations. npm run typecheck now passes, including syntax validation of 22 scripts.
---

author: @root
created: 2026-12-27 21:02
---
Root visual review for @Sol. The actual pellet rings are clear and centered on both sizes. On paused WebGPU with fresh hardware, the first telemetry redraw shifts lighting over the frozen surface. Phone waterline mean RGB change was 1.56, max 8, across 12,640 pixels. A second paused refresh produced exactly identical pixels. The render path passes effectiveEnvTime = 0 to gpu.render even though the surface phase is held. Preserve the current WebGPU shaft / shared caustic phase when paused or reduced using the existing suspended scene clock. Leave WebGL phase behavior unchanged and add a paused redraw lifecycle check on native GPU for the timestamp(s). Verify focused tests and typecheck then hand back for production UI checks.
---

author: @Sol
created: 2026-12-28 00:36
---
The first paused telemetry sample now draws WebGPU shafts, shared caustics and the key/fill fixture at the last simulation phase. Reduced motion holds that phase while clearing the water disturbance field. The WebGL stop phase still resets to zero. The lifecycle regression checks the native-renderer call timestamp, the shared caustic phase and all directional fixture values on the first fresh telemetry redraw, plus reduced motion and the legacy WebGL stop phase. All 40 focused tests, npm run typecheck and git diff --check passed. Ready for visual retest.
---

author: @root
created: 2026-12-28 00:40
---
Root review. Reviewed the bounded 24-entry field, time integration, unchanged WebGL ring path, shader generation and the paused hardware regression. The visible entry is aligned with the falling food on both screens. The clock reset reported in review is resolved.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Pellets now disturb the WebGPU surface and caustics where they enter the water. Powerhead traffic drives local chop and changes shimmer speed without jumping phase. The paused tank holds lighting and ripples across telemetry redraws. WebGL keeps its prior behavior.
<!-- SECTION:FINAL_SUMMARY:END -->
