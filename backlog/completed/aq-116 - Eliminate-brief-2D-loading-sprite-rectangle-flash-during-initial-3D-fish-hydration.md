---
id: AQ-116
title: >-
  Eliminate brief 2D loading sprite rectangle flash during initial 3D fish
  hydration
status: Done
assignee:
  - '@root'
created_date: '2026-12-09 04:43'
updated_date: '2026-12-09 05:25'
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
- [x] #1 Zero dark-blue rectangular bounding-box cards flash during initial page load or lazy 3D fish hydration at 1440x900 and 402x874
- [x] #2 aquarium-lifecycle.test.ts and look-dev readiness behavior continue to pass with 0 console errors
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect fallback fish sprite creation, material transparency/alphaTest/texture loading, and lazy 3D swap in src/rendering/scene/aquarium.ts. 2. Root-cause why dark-blue rectangular bounding-box quads flash while lazy GLBs hydrate (likely un-decoded Texture or depthWrite/color/shadow/depth-prepass on the placeholder PlaneGeometry!). 3. Fix cleanly while preserving aquarium-lifecycle.test.ts fallback and readiness contracts. 4. Verify with aquarium-lifecycle.test.ts, typecheck, build, and live 1440x900 & 402x874 browser initial-load captures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root-caused the dark-blue rectangular bounding-box flash to two interacting behaviors: (1) buildSprite() in aquarium.ts left fallback PlaneGeometry quads visible=true while TextureLoader's async .webp was still backed by Three.js's opaque 1x1 black placeholder (alpha 255 > alphaTest 0.2), and (2) RaymarchedShaftPass.renderDepth() stamped visible alpha-masked fallback quads via scene.overrideMaterial into the god-ray depth buffer. Fixed by keeping fallback sprites visible=false until texture onLoad decodes positive dimensions, setting depthWrite=false, castShadow=false, and userData.shaftNonOccluder=true, and excluding shaftNonOccluder and transparent depthWrite=false meshes from RaymarchedShaftPass.renderDepth(). Verified with 64/64 tests (aquarium-lifecycle 54/54, light-shafts 10/10 including new AQ-116 regression test), npm run typecheck, npm run build, and live early-hydration + settled browser captures at 1440x900 (step_217.png, step_219.png) and 402x874 (step_221.png, final_step_225.png) with 0 console/network errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Eliminated brief dark-blue rectangular bounding-box loading flashes during initial lazy 3D fish hydration by hiding fallback sprite quads until their WebP textures finish decoding and excluding alpha-masked fallback sprites and transparent depthWrite=false fin meshes from RaymarchedShaftPass's depth prepass.
<!-- SECTION:FINAL_SUMMARY:END -->
