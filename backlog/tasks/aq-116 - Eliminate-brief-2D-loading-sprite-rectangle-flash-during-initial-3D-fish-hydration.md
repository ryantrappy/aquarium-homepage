---
id: AQ-116
title: >-
  Eliminate brief 2D loading sprite rectangle flash during initial 3D fish
  hydration
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-09 04:43'
labels:
  - neon_investigations
dependencies: []
priority: medium
type: bug
ordinal: 152000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Live browser verification (`step_109.png`) revealed that immediately after initial tank paint—while lazy-loaded 3D fish GLBs (`desjardins-sailfin-tang`, `blue-green-chromis`, `six-line-wrasse`, `yellow-watchman-goby`) are still downloading—temporary dark-blue rectangular bounding-box sprite quads briefly appear in mid-water before disappearing once the 3D models swap in.

### Investigation & Fix Plan
1. Inspect the placeholder/loading fish sprite material and swap lifecycle in `src/rendering/scene/aquarium.ts` (check alpha blending, `alphaTest`, `transparent`, `depthWrite`, and why a dark-blue rectangular card background shows around fallback sprites).
2. Either fix fallback sprite alpha/transparency cleanly or defer revealing lazy-loaded fish until their 3D GLB is ready (with a smooth scale/fade-in), while preserving `aquarium-lifecycle.test.ts` readiness and fallback contracts.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Zero dark-blue rectangular bounding-box cards flash during initial page load or lazy 3D fish hydration at 1440x900 and 402x874
- [ ] #2 aquarium-lifecycle.test.ts and look-dev readiness behavior continue to pass with 0 console errors
<!-- AC:END -->
