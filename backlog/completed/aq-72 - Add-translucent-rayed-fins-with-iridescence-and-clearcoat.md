---
id: AQ-72
title: Add translucent rayed fins with iridescence and clearcoat
status: Done
assignee:
  - '@Sol'
created_date: '2026-11-08 00:30'
updated_date: '2026-12-23 20:05'
labels:
  - modeling
  - photorealism
  - rendering
dependencies:
  - AQ-12
  - AQ-70
  - AQ-70.8
references:
  - src/rendering/scene/aquarium.ts
  - src/rendering/scene/alpha-picking.ts
  - scripts/build-splat-fish-glbs.mjs
  - scripts/sync-blender-override.mjs
  - AQ-70.8
documentation:
  - docs/rendering.md
  - docs/fish-assets.md
priority: '2'
type: feature
ordinal: 72
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Upgrade fish fin and body materials so pectoral, dorsal, anal, and caudal fins exhibit backlit translucency and visible fin-ray structure while body scales show subtle view-dependent guanine iridescence (n ~ 1.83) and wet mucus clearcoat (n ~ 1.35). Coordinate with the renderer contract in AQ-70.8 and ensure any Blender material/UV edits are saved to src/rendering/assets/splat-fish/blend/<species>.blend, exported to src/rendering/assets/splat-fish/overrides/<species>.glb, synced via node scripts/sync-blender-override.mjs --learn-guide, and committed to Git.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Pectoral, dorsal, anal and caudal fins are translucent with visible ray structure on the promoted fish models
- [x] #2 Iridescence is visible and angle-dependent on species that have it, without looking like a rainbow overlay
- [x] #3 Clearcoat mucus sheen is present on fish bodies and does not wash out base colours
- [x] #4 Fin materials are verified at 1440x900 and 402x874, with click targets and occlusion unchanged
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Root agent reviews the completed work before the task is marked Done.
- [x] #2 Codex subagents follow the model and reasoning settings in AGENTS.md.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Implement species-accurate WebGPU fin optics (webgpu-fish-fins.ts) across all 17 swimming species: radial rayed translucent pectorals (hyaline vs pigmented per species) with feathered trailing edges, median-plane dorsal/anal/caudal backlit translucency and anatomical ray relief with dark-border pigment gating, and restrained view-angle guanine iridescence. 2. Wire into webgpu-fish-shading.ts, webgpu-surfaces.ts, and webgpu.ts while preserving blue-tang PR #118 matte-satin roughness and leaving WebGL unchanged. 3. Add unit tests (webgpu-fish-fins.test.ts) and verify live native WebGPU Max at 1440x900 and 402x874 with full 22-species stocking, click targets, and occlusion.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-21 Species-Selective Guanine Iridescence & Wet Mucus Clearcoat (AQ-72 AC #2, AC #3): Added SPECIES_OPTICAL_PROFILES and upgradeFishMaterialForPhotorealism in src/rendering/scene/fish-flex-material.ts configuring view-dependent guanine iridescence (iridescenceIOR = 1.83, thickness 175-360 nm, species-tuned intensities 0.08-0.48 across all 16 species), wet mucus clearcoat (ior = 1.35, clearcoat 0.34-0.46, clearcoatRoughness 0.09-0.13 wired to ORM roughnessMap and micro-normalMap when present), and backlit fin sheen. Verified with src/rendering/scene/fish-flex-material.test.ts (7/7), verify-fish-clip-player.mjs --runtime, typecheck, and build. AC #1 and AC #4 remain open for Root viewport review.

2026-12-23 (AQ-72 completed): Added src/rendering/scene/webgpu-fish-fins.ts covering all 17 swimming species with biologically accurate pectoral opacity/ray-count/edge-fade, median-plane dorsal/anal/caudal backlit translucency + radial fin-ray structure + dark-rim pigment gating + hyaline tail water transmittance on glassy-tailed species (Copperband, Chromis, Banggai, Goby, Blenny, Six-line), and restrained view-angle guanine iridescence (no rainbow overlay), while preserving PR #118 blue-tang matte-satin roughness and leaving WebGL untouched. Verified with npm run typecheck (22 scripts), check-reef-asset-manifests.mjs (32 files), verify-fish-clip-player.mjs --runtime (22 assets), npm test (132/132 files, 1,402/1,402 tests including webgpu-fish-fins.test.ts 4/4), npm run build, and live native Chrome WebGPU Max at 1440x900 and 402x874 with all 22 inhabitants (min hit targets 44px, active rock occlusion, 0 console errors; evidence in docs/asset-evidence/aq72/).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented species-accurate translucent rayed pectoral, dorsal, anal, and caudal fin optics plus restrained view-angle guanine iridescence across all 17 swimming fish on WebGPU (webgpu-fish-fins.ts, webgpu-fish-shading.ts, webgpu-surfaces.ts, webgpu.ts) while leaving WebGL unchanged; verified by 1,402 tests, typecheck, build, and live 1440x900 and 402x874 WebGPU captures with click targets and occlusion intact.
<!-- SECTION:FINAL_SUMMARY:END -->
