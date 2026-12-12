---
id: AQ-119
title: >-
  Clean jagged ventral fin silhouettes on benthic splat-fish and evaluate Yellow
  Tang runtime model promotion
status: Done
assignee:
  - '@root'
created_date: '2026-12-09 04:43'
updated_date: '2026-12-12 03:59'
labels:
  - neon_investigations
  - modeling
dependencies: []
documentation:
  - docs/asset-evidence/aq119/README.md
priority: low
type: enhancement
ordinal: 155000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Studio audit renders (`aq91-*-profile.png`) still show notched/ragged or dark-shaded ventral pelvic fin silhouettes extracted from 2D reference cutouts on `yellow-watchman-goby`, `tailspot-blenny`, `royal-gramma`, and `firefish`, plus a tiny pale streak near the eye on `banggai-cardinalfish`. Separately, runtime currently loads the 7,104-tri proof model `src/rendering/proof/candidate-real-tang.glb` (now upgraded with velvety micro-scale PBR maps) while a higher-detail 17,226-tri project-authored `src/rendering/assets/fish/fish-yellow-tang.glb` also exists in the repo.

### Investigation & Fix Plan
1. Clean/re-sculpt the ventral pelvic fin silhouettes on `yellow-watchman-goby`, `tailspot-blenny`, `royal-gramma`, and `firefish` (plus clean the tiny eye artifact on `banggai-cardinalfish`) and rebuild overrides.
2. Side-by-side visual, rig-motion, and performance comparison of `fish-yellow-tang.glb` vs upgraded `candidate-real-tang.glb` in the live tank; either promote the better model or document why `candidate-real-tang.glb` remains preferred.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Ventral pelvic fins on yellow-watchman-goby, tailspot-blenny, royal-gramma, and firefish have smooth anatomical contours with no jagged dark cutouts, and banggai-cardinalfish eye is clean
- [x] #2 Recorded side-by-side visual and budget evaluation of fish-yellow-tang.glb vs candidate-real-tang.glb with explicit promotion decision
- [x] #3 Updated overrides/blends synced and passing fish-scale.test.ts, splat-fish-contract.test.ts, fish-turning.test.ts, and budgets.test.ts
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect studio profile renders and meshes of yellow-watchman-goby, tailspot-blenny, royal-gramma, firefish, and banggai-cardinalfish to pinpoint ventral pelvic fin notch geometry/UVs and the pale eye streak. 2. Add smooth anatomical ventral pelvic fin contour smoothing & dark-cutout texture cleanup + banggai eye cleanup in fish_head_sculpt_common.py, rebuild the 5 species in headless Blender, and sync via scripts/sync-blender-override.mjs --fish-overrides. 3. Render side-by-side Cycles studio comparisons and inspect rig/animation/scale/budget telemetry for fish-yellow-tang.glb vs candidate-real-tang.glb; promote or document objective decision. 4. Verify fish-scale.test.ts, splat-fish-contract.test.ts, fish-turning.test.ts, budgets.test.ts, typecheck, build, and live 1440x900 browser capture.

Root review of 7106dcd. Inspect saved Blender sources and their exported rigs, render the five revised fish and both tangs, compare in the laptop aquarium at matched size, verify service interaction and the required test suites, then record the selection and any outstanding model issues.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review 2026-12-11. Replaced flawed distal surfaces with weighted closed sections, fixed descending pigment masks and wrist UVs, and prevented the scene from overriding translucent fin shadow exclusions. Reopened all five packed native files and byte-matched the 15 images to both GLBs and their PNGs. Ran --learn-guide then --fish-overrides. The four new geometry checks failed at 7106dcd and pass here. Seven suites including the four required suites passed 106/106. Typecheck, build, 32-file check and 21 runtime clip resets passed. The full run had 1110 passes and four failures, all independently reproduced at 7106dcd in custom-coral-colony, reef-mesh-navigation and reef-nsa. The Cycles profiles, synchronized 50-draw samples, click and motion checks and promotion rationale are in docs/asset-evidence/aq119/README.md.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-12 03:51
---
Root rejected the previous fin pass at 7106dcd. Runtime Cycles profiles still show a fork on the goby, loose dark points on blenny and firefish, and a filament on the gramma. Descending smoothstep masks currently lose the sign of the interval. Preserve the existing head sculpts and rigs, rebuild the distal lobes from clean cross sections, repair texture masks and inspect again. The Banggai pupil is clean under studio light.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Root accepted the four smooth lower fins and clean cardinalfish eye after reviewing the exported profiles. Kept the more natural current Yellow Tang at 8,716 total triangles and softened its scale relief. Verified 106 tests and a real 1440×900 service click, Pause and both dialogs. Broader photo realism and clearance remain separate.
<!-- SECTION:FINAL_SUMMARY:END -->
