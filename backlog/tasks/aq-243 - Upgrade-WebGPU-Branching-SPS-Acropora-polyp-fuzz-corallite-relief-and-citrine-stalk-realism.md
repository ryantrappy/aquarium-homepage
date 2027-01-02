---
id: AQ-243
title: >-
  Upgrade WebGPU Branching SPS Acropora polyp fuzz, corallite relief, and
  citrine stalk realism
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 16:28'
updated_date: '2027-01-02 16:41'
labels:
  - webgpu
  - coral
  - photorealism
dependencies: []
priority: high
type: enhancement
ordinal: 93000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Address Round-4 blind photorealism audit findings on branching SPS/Acropora colonies (purple staghorn, pink-purple right staghorn, and center green citrine stalks): expand radial polyp extension and warm translucent polyp fuzz, replace abrupt chalky tip caps with organic calcified growth-tip gradients and wet calcareous porosity, and give center citrine stalks fuzzy hydrated golden-lime polyps on WebGPU.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Branching Acropora staghorn colonies show richer radial polyp fuzz, deeper corallite rim relief, wet calcareous sheen, and natural pale-lavender/pink calcified growth tips instead of stark white blotches.
- [x] #2 Center green citrine Acropora stalks replace stubby matte clay cylinders with hydrated yellow-green corallite micro-relief and abundant warm golden-citrine extended polyps.
- [x] #3 All automated branch-tissue, acropora, and terrace tests plus npm run typecheck and npm run build pass with zero console errors in 1440x900 and 402x874 WebGPU Max and 1440x900 WebGL fallback.
- [x] #4 Pixel-registered before/after WebGPU Max Zen-mode comparison images are committed and embedded in the PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Expand staghorn and citrine radial polyp fuzz in branch-tissue.ts (respecting whorls>388, non-saturated reach, valid face normals, and 100<citrine<369 contracts) with warmer translucent polyp hues.
2. Upgrade webgpu-acropora.ts to soften stark white tip blotches into natural pale-lavender/rose calcified growth tips, deepen radial corallite rim/pore contrast, add wet calcareous mucus sheen, and lift translucent backlit branch rim scatter.
3. Upgrade the citrine Acropora branch in webgpu-terrace.ts from dry matte clay stalks to hydrated luminous lime-citrine tissue with fine calcareous micro-relief, pale butter-yellow axial tips, and warm backlit polyp fuzz.
4. Verify typecheck, Vitest suites, build, and 1440x900 + 402x874 WebGPU Max & WebGL fallback captures, inspect before/after crops, and open PR 2.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU-only Branching SPS Acropora & Citrine realism upgrade:
- branch-tissue.ts: expanded staghorn radial polyp crown fullness (wider feathery arms within the vertex-count cap) and dramatically expanded citrine Acropora active polyp coverage across branch tips.
- webgpu-acropora.ts: replaced abrupt chalky white tip blotches with pigment-tinted luminous axial growth tips, deepened radial corallite lip/pore relief and calcareous normal micro-texture, lowered roughness to hydrated wet mucus sheen (0.16..0.36), and tinted extended polyps warm translucent golden-tan.
- webgpu-terrace.ts (citrine branch): upgraded stubby matte clay stalks with dedicated two-scale calcareous corallite relief (0.0048 & 0.0019), recessed pores, glowing lime-gold polyp rosettes, wet sheen (0.14..0.34), and vibrant emerald-citrine axial tips.
- Verified: npm run typecheck, Vitest (reef-growth, webgpu-acropora, webgpu-terrace, webgpu-corallites — 66/66 passed), node scripts/check-reef-asset-manifests.mjs, npm run build.
- Browser verification (http://127.0.0.1:5257): 1440x900 WebGPU Max Zen-mode capture (0 console errors), 402x874 WebGPU Max (0 console errors), 1440x900 WebGL fallback (0 console errors).
- Evidence committed under docs/asset-evidence/aq243-acropora-sps/.
<!-- SECTION:NOTES:END -->
