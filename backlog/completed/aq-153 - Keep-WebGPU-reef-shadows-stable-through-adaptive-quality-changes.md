---
id: AQ-153
title: Keep WebGPU reef shadows stable through adaptive quality changes
status: Done
assignee:
  - '@root'
created_date: '2026-12-20 15:26'
updated_date: '2026-12-20 15:36'
labels:
  - rendering
  - performance
dependencies: []
references:
  - src/rendering/scene/aquarium.ts
  - AQ-76
documentation:
  - docs/rendering.md
  - docs/photorealism-budgets.md
  - AGENT_TASKS.md
type: bug
ordinal: 207000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Two user captures 42 seconds apart show all cast shadows under the arch and colonies disappearing and returning, with the whole scene stalling on each transition. The Standard renderer changes its lighting when quality adapts under load.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Reef shadows persist on WebGPU through sustained slow frames and recovery while adaptive cost reductions still work.
- [x] #2 A transition between Balanced and Low does not recompile lighting pipelines, resize the canvas or draw an extra scene frame.
- [x] #3 Exercise the round trip in regression tests and verify the result locally with native WebGPU, preserving locked quality presets and the WebGL fallback.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reproduce the shadow dropout and measure WebGPU pipeline creation, render count and timing during controlled slow and recovery frames.
2. Keep the WebGPU key light bound, reuse its map between lower-frequency updates under load and skip extra resize renders. Check the High transition for related pipeline churn.
3. Cover overload and recovery with lifecycle regression tests. Check native 1440×900 WebGPU, locked quality presets and WebGL compatibility, update the quality contract, then review and commit.

4. Use the same linear scene target across all WebGPU tiers. Skip costly post-processing on Balanced and Low and measure pipeline creation again.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reproduction at 195d32b on local Chrome WebGPU (Metal, 1440×900 CSS, device scale 2, five default fish). Supplied slow then healthy animation timestamps in a disposable browser. The bright sand under the arch matched the reported dropout on Low. WebGPU created 44 render pipelines entering Low and 55 returning to Balanced. The transition callbacks took 747.5 and 710.8 ms respectively. Each drew the scene twice. High to Balanced created 52 pipelines and returning to High created 50. The lifecycle regression failed at key.castShadow = false before the change.

Root review on Chrome Metal. The first fix still built two pipelines and left a hitch on the first Balanced draw. Preparing the plane and direct output during hidden loading removed that remaining churn. With 32 ms then 16.67 ms animation timestamps the four tier transitions took 10.8, 8.6, 4.7 and 9.0 ms of CPU callback time. Each submitted one scene draw with zero new WebGPU render pipelines. Low refreshed 2 of 12 frames versus 4 of 12 in Balanced. Mean encoded luma in a 70×15 px sand sample beneath the arch (x=691, y=730) measured 60.7, 59.8 and 61.2 in Balanced, Low and recovered Balanced, versus 61.1, 146.4 and 62.9 before the fix. The controller regression covers the live shadow flag, refresh counts, buffer ratio changes and no layout resize.

All 1,346 tests in 123 files passed with two workers. Typecheck including 22 script checks, production build and diff check passed. Local production at 1440×900 CSS and 2× with 14 configured species including the grouper passed in WebGPU Max and Standard and forced WebGL. Pause held all label positions, resume restored movement, Settings opened and no page or request errors were observed. During a 19-second real-time Standard sample after load, 384 browser callbacks had a maximum gap of 100 ms and zero pipeline creations. These measurements cover the transition bug only, not a sustained frame-rate guarantee. No deployment or asset changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
WebGPU keeps its shadow map visible through load and recovery, refreshes less frequently on Low and reuses one scene target. Removed redundant scene draws during tier changes. Verified with a failing-then-passing controller regression, native WebGPU pipeline counts and arch shadow samples, production checks with 14 fish and the full suite.
<!-- SECTION:FINAL_SUMMARY:END -->
