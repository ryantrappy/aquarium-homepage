---
id: AQ-115
title: >-
  Replace opaque floating 3D pectoral flaps and double-baked flank fins on
  sculpted splat-fish
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-09 04:43'
labels:
  - neon_investigations
  - modeling
dependencies: []
priority: high
type: enhancement
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Studio audit renders (`aq91-*-profile.png`) show that even after tucking the pectoral paddles closer in `fish_head_sculpt_common.py`, the 12 sculpted splat-fish still mount an opaque solid 3D pectoral fin mesh directly over a second flat painted pectoral fin baked into the flank BaseColor texture (most noticeable on `firefish`, `yellow-watchman-goby`, and `copperband-butterflyfish`, where an opaque flap casts a shadow over the painted fin underneath).

### Investigation & Fix Plan
1. Inpaint/clean the baked 2D pectoral fin footprint out of each species flank BaseColor texture using surrounding scale/body color.
2. Separate `pectoral_L` / `pectoral_R` into a dedicated `fin`-role sub-primitive/material with soft alpha-feathered translucent membranes and crisp radial fin rays so `classifyFishMaterialPartRole` applies the backlit translucent `fin` optical profile.
3. Verify clean sorting/depth behavior in Three.js with zero alpha-fringe halos and zero regressions on `splat-fish-contract.test.ts` and `budgets.test.ts`.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 No splat-fish displays a double-rendered pectoral fin or opaque cardboard-like pectoral flap over its flank
- [ ] #2 Articulated pectoral fins use translucent rayed fin shading and pass splat-fish-contract.test.ts, chromis-contour.test.ts, and budgets.test.ts
- [ ] #3 Verified in Blender studio renders and live 1440x900 browser captures across firefish, yellow-watchman-goby, copperband-butterflyfish, mandarin-dragonet, royal-gramma, and flame-angelfish
<!-- AC:END -->
