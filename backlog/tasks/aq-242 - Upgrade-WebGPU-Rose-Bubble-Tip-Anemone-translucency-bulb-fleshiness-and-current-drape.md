---
id: AQ-242
title: >-
  Upgrade WebGPU Rose Bubble-Tip Anemone translucency, bulb fleshiness, and
  current drape
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 16:28'
updated_date: '2027-01-02 16:31'
labels:
  - webgpu
  - coral
  - photorealism
dependencies: []
priority: high
type: enhancement
ordinal: 92000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Address Round-4 blind photorealism audit findings on the Rose Bubble-Tip Anemone (coral_14_rose_anemone_rightlow): replace rigid, opaque matte-pink cone tentacles with soft, current-draped, plump translucent gelatinous bulbs with wet mucus sheen and backlit ruby-peach subsurface scattering on WebGPU while keeping WebGL compatibility and clownfish host deflection intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 WebGPU Rose Bubble-Tip Anemone tentacles exhibit soft, current-swept fleshy curvature and rounded translucent bubble bulbs rather than stiff matte cones.
- [x] #2 WebGPU anemone tissue shading delivers glistening wet mucus specular sheen, deep burgundy oral-disc contrast, and backlit ruby-peach subsurface glow without chalky opaque tips.
- [x] #3 All automated geometry, deflection, and shader tests plus npm run typecheck and npm run build pass with zero console errors in 1440x900 and 402x874 WebGPU Max and 1440x900 WebGL fallback.
- [x] #4 Pixel-registered before/after WebGPU Max Zen-mode comparison images are committed and embedded in the PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Enhance Rose BTA tentacle curvature, cohesive current drape, and plump gelatinous bubble-bulb fullness in reef-tentacles.ts (non-torch branch only) while preserving all reef-growth.test.ts tip-gap, orientation, and compact-LOD invariants.
2. Upgrade shadeBubble in webgpu-coral-tissue.ts with wet mucus specular sheen, deep translucent burgundy-plum oral disc contrast, rich ruby-rose/peach backlit subsurface transmission, and pearlescent translucent coral-pink bubble tips.
3. Verify typecheck, Vitest suites, build, and 1440x900 + 402x874 WebGPU Max & WebGL fallback captures, then visually confirm before/after crop improvement and open PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU-only Rose Bubble-Tip Anemone realism upgrade:
- reef-tentacles.ts (non-torch branch): widened BUBBLE vesicle profile, raised bubble-inflation ratio and minimum fleshy tip radius so tentacles form soft rounded vesicles rather than pointy cones, and added cohesive current-swept curvature while preserving tip gap (>0.02149), upward tip tilt, and LOD parity.
- webgpu-coral-tissue.ts (shadeBubble): shifted chalky matte pink to wet gelatinous mucus sheen (roughness 0.08..0.44), deeper wine-rose oral base, richer ruby-coral/peach-rose translucent bubble tips, and stronger backlit subsurface transmission.
- Verified: npm run typecheck, Vitest (reef-growth, webgpu-anemone, webgpu-anemone-deflection, webgpu-secondary-coral-polish, anemone-host — all passed), node scripts/check-reef-asset-manifests.mjs, npm run build.
- Browser verification (http://127.0.0.1:5255): 1440x900 WebGPU Max Zen-mode capture (0 console errors), 402x874 WebGPU Max (0 console errors), 1440x900 WebGL fallback (0 console errors).
- Evidence committed under docs/asset-evidence/aq242-rose-anemone/.
<!-- SECTION:NOTES:END -->
