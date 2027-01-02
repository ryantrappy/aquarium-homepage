---
id: AQ-247
title: >-
  Upgrade WebGPU Zoanthid Mats & Upper-Right Green Star Polyp Mound natural
  closure variety and purple stolon mat
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 16:28'
updated_date: '2027-01-02 17:02'
labels:
  - webgpu
  - coral
  - photorealism
dependencies: []
priority: high
type: enhancement
ordinal: 97000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Address Round-4 blind photorealism audit findings on Zoanthid mats and the upper-right Green Star Polyp mound: introduce broader natural polyp closure/cupping variety, softer fleshy hydrated lashes, and subtle cross-colony pigment diversity on Zoanthids, and replace spiky CG turf/black AO on the GSP mound with cohesive current-swept silky emerald-lime star polyps emerging from a visible fleshy purple-plum Briareum stolon mat on WebGPU.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Zoanthid mats display realistic mixtures of closed rounded buds, half-cupped discs, and softly undulating wet fleshy crowns with natural colony-to-colony tonal variation.
- [x] #2 Upper-right Green Star Polyp mound shows cohesive current-swept silky luminous emerald-lime polyps emerging from a visible fleshy plum-purple Briareum stolon mat rather than dark spiky Astroturf.
- [x] #3 All automated zoanthid, cushion-polyp, and coral shader tests plus npm run typecheck and npm run build pass with zero console errors in 1440x900 and 402x874 WebGPU Max and 1440x900 WebGL fallback.
- [x] #4 Pixel-registered before/after WebGPU Max Zen-mode comparison images are committed and embedded in the PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Enrich natural Zoanthid polyp closure/cupping variety, organic disc tilt/undulation, and softer fleshy irregular skirt lashes in zoanthid-crowns.ts while preserving exact parent/bud counts, standard/max crown parity, and all five zoanthid pigment ratios.
2. Upgrade shadeZoanthids in webgpu-coral-tissue.ts with wet gelatinous mucus sheen (0.14..0.38), deeper organic oral-slit shading, soft translucent skirt-tip glow, and subtle world-space colony tonal variation so adjacent patches feel naturally distinct.
3. Add cohesive current-swept tuft flow and wavy length variety to the 6,200 GSP tips in cushion-polyps.ts (preserving uv1.x<0.98 untouched, tips.size=6200, 0<min, max-min>0.008, max<0.021).
4. Upgrade shadeCushion in webgpu-coral-tissue.ts (preserving deepValley string for zero test conflict) to reveal a fleshy dusty-purple/plum Briareum encrusting stolon mat between valleys and turn spiky dark turf into silky, luminous translucent emerald-lime star polyps with wet sheen.
5. Verify typecheck, Vitest, build, 1440x900 + 402x874 WebGPU Max & WebGL fallback, visually inspect both before/after crops, and open PR 6.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU-only Zoanthid Mats & Upper-Right Green Star Polyp Mound realism upgrade:
- zoanthid-crowns.ts: widened natural daylight closure/cupping variety so mats mix closed fleshy dome buds, half-cupped tilted polyps, and organically undulating open crowns with plumper, softer water-filled skirt lashes (preserving all five zoanthid pigment contracts and standard/max LOD parity).
- webgpu-coral-tissue.ts (shadeZoanthids): lowered roughness to wet gelatinous mucus sheen (0.10..0.42), boosted translucent backlit skirt glow, and added subtle world-position colony morph tinting so adjacent mats read as distinct natural colonies.
- cushion-polyps.ts: swept the 6,200 extended GSP tips cohesively in wavy reef-current tuft clusters while leaving retracted valleys exposing the basal mat (preserving uv1.x<0.98 untouched and length bounds).
- webgpu-coral-tissue.ts (shadeCushion): revealed an authentic fleshy dusty-plum/mauve Briareum encrusting stolon mat confined to base crevices and retracted valleys beneath silky, wet, luminous emerald-lime star polyps.
- Verified: npm run typecheck, Vitest (reef-growth, webgpu-secondary-coral-polish — 68/68 passed), node scripts/check-reef-asset-manifests.mjs, npm run build.
- Browser verification (http://127.0.0.1:5263): 1440x900 WebGPU Max Zen-mode capture (0 console errors), 402x874 WebGPU Max (0 console errors), 1440x900 WebGL fallback (0 console errors).
- Evidence committed under docs/asset-evidence/aq247-zoanthids-gsp/.
<!-- SECTION:NOTES:END -->
