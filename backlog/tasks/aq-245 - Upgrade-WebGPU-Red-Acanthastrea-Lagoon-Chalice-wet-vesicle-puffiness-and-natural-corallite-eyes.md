---
id: AQ-245
title: >-
  Upgrade WebGPU Red Acanthastrea & Lagoon Chalice wet vesicle puffiness and
  natural corallite eyes
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 16:28'
updated_date: '2027-01-02 19:33'
labels:
  - webgpu
  - coral
  - photorealism
dependencies: []
priority: high
type: enhancement
ordinal: 95000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Address Round-4 blind photorealism audit findings on Red Acanthastrea and Lagoon Echinophyllia Chalice: replace dry ribbed rubber Acan donuts with plump, water-filled glossy translucent crimson vesicles and replace stylized pitch-black/neon-amber Chalice folds with hydrated teal-slate verrucae tissue, marbled fleshy corallite eyes, and softly blended growing margins on WebGPU.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Red Acanthastrea polyps read as plump, water-filled glossy translucent crimson vesicles with wet specular highlights, softened organic marbling, and backlit fleshy glow instead of matte ribbed rubber.
- [x] #2 Lagoon Echinophyllia Chalice shows hydrated slate-teal/jade verrucae tissue, natural marbled warm-amber corallite eyes without cartoonish neon contrast, wet sheen, and a softly blended calcified turquoise margin.
- [x] #3 All automated acan-tissue, chalice-growth, and coral shader tests plus npm run typecheck and npm run build pass with zero console errors in 1440x900 and 402x874 WebGPU Max and 1440x900 WebGL fallback.
- [x] #4 Pixel-registered before/after WebGPU Max Zen-mode comparison images are committed and embedded in the PR.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Soften and plump the 3D water-filled fleshy polyp vesicle lobes in acan-tissue.ts while keeping exact color.y/color.z ring encoding and acanGrowth bounds intact.
2. Upgrade shadeAcan in webgpu-coral-tissue.ts from dry ribbed rubber donuts to glossy wet gelatinous water-filled crimson-coral vesicles (low mucus roughness 0.08..0.24, softened organic marbled striping, strong backlit ruby-orange subsurface transmission, and luminous translucent feeding tips).
3. Upgrade webgpu-chalice.ts (shadeChalice) from stylized pitch-black folds with neon-amber polka dots to hydrated slate-teal/jade verrucae tissue, softer marbled fleshy corallite eyes, wet underwater mucus sheen, and a softly blended calcified turquoise-lavender growing rim.
4. Verify typecheck, Vitest, build, 1440x900 + 402x874 WebGPU Max & WebGL fallback, visually confirm before/after crop improvement, and open PR 4.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU-only Red Acanthastrea & Lagoon Echinophyllia Chalice realism upgrade:
- acan-tissue.ts: softened sharp radial rubbery pleats while inflating plump asymmetric pillowy water-filled vesicles and lengthening delicate feeding tips (preserving exact color.y/color.z ring contracts and acanGrowth bounds).
- webgpu-coral-tissue.ts (shadeAcan): replaced dry chalky striped matte rubber with glossy wet mucus sheen (roughness 0.07..0.74), subtle internal marbled iridescence, fine water-blister micro-vesicle normals, and stronger backlit ruby-coral translucent transmission.
- webgpu-chalice.ts (shadeChalice): lifted crushed pitch-black stylized folds to hydrated slate-teal/jade verrucae tissue with wet sheen (roughness 0.12..0.36), replaced cartoonish neon-amber stickers with natural warm-coral marbled corallite eyes, and blended a pale seafoam-turquoise calcified growing rim into the rock.
- Verified: npm run typecheck, Vitest (reef-growth, webgpu-terrace, webgpu-secondary-coral-polish — 70/70 passed), node scripts/check-reef-asset-manifests.mjs, npm run build.
- Browser verification (http://127.0.0.1:5259): 1440x900 WebGPU Max Zen-mode capture (0 console errors), 402x874 WebGPU Max (0 console errors), 1440x900 WebGL fallback (0 console errors).
- Evidence committed under docs/asset-evidence/aq245-acan-chalice/.

PR #230 review revision:
- Red Acan (webgpu-coral-tissue.ts shadeAcan): retained the new soft inflated geometry in acan-tissue.ts, raised roughness from glossy 0.07..0.18 back to velvety fleshy underwater satin (0.35..0.84), restored crisp fine radial granule micro-relief, and broke up radial white stripe regularity with multi-scale blotchy fleshy mottling (Passion Red Acan reference).
- Lagoon Chalice (webgpu-chalice.ts shadeChalice): removed metallic sheen (roughness 0.45..0.69), restored deep velvety indigo-slate living tissue with matte bumpy verrucae, and restored rich saturated fiery tangerine-orange corallite eyes without white washout (Miami Hurricane Chalice reference).
- Re-verified: npm run typecheck, Vitest (70/70 passed), manifest check, npm run build, unobstructed 1440x900 WebGPU Max Zen-mode capture (0 errors), 402x874 WebGPU Max (0 errors), 1440x900 WebGL fallback (0 errors).
<!-- SECTION:NOTES:END -->
