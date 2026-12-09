---
id: AQ-119
title: >-
  Clean jagged ventral fin silhouettes on benthic splat-fish and evaluate Yellow
  Tang runtime model promotion
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-09 04:43'
labels:
  - neon_investigations
  - modeling
dependencies: []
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
- [ ] #1 Ventral pelvic fins on yellow-watchman-goby, tailspot-blenny, royal-gramma, and firefish have smooth anatomical contours with no jagged dark cutouts, and banggai-cardinalfish eye is clean
- [ ] #2 Recorded side-by-side visual and budget evaluation of fish-yellow-tang.glb vs candidate-real-tang.glb with explicit promotion decision
- [ ] #3 Updated overrides/blends synced and passing fish-scale.test.ts, splat-fish-contract.test.ts, fish-turning.test.ts, and budgets.test.ts
<!-- AC:END -->
