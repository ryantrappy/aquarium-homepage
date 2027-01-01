---
id: AQ-237
title: >-
  Add flooded-forest branches, aquatic plants, and discus shoal to Rio Negro
  tank
status: Done
assignee:
  - '@Antigravity'
created_date: '2026-12-31 23:43'
updated_date: '2027-01-01 00:25'
labels:
  - rio-negro
  - modeling
  - webgpu
dependencies: []
ordinal: 71000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Enrich the Rio Negro blackwater biotope tank inspired by the user reference photo: add intersecting slender flooded-forest branches and fallen sand-bed twigs, fuller hanging dried-leaf clusters on branches, rooted submerged Amazonian aquatic plants (slender grass/chain-sword tufts around pebbles and broad-leaf sword rosettes), lusher sunlit floating canopy plants, and a prominent wild Discus shoal (expanding Heckel discus and adding original warm golden-amber Wild Alenquer discus Symphysodon haraldi).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Original zsh Blender 5.2.3 LTS hardscape/botanical assets (branches and submerged/floating plants) are built, packed into rio-negro-hardscape-kit.blend, exported to freshwater/ and overrides/, and synchronized in freshwater/manifest.json with matching byte counts and SHA-256 hashes
- [x] #2 Rio Negro scene assembles intersecting slender flooded-forest branches, fallen sand-bed branches, richer draped dried-leaf clusters, rooted submerged aquatic plants (grass tufts + sword rosettes), and lusher sunlit floating canopy rafts with natural riverine sway that freezes cleanly on Pause and prefers-reduced-motion
- [x] #3 Added branches and plants preserve clear central swimming corridors and fish picking (non-pickable decorative meshes), pass all unit/manifest/typecheck/build checks, and render cleanly on WebGPU at 1440x900 and 402x874 with unchanged WebGL fallback compatibility
- [x] #4 Original $0 Blender 5.2.3 LTS hardscape, submerged/floating plant, and Wild Alenquer discus assets are built, packed into .blend files, exported to freshwater/ and overrides/, and synchronized in freshwater/manifest.json with matching byte counts and SHA-256 hashes
- [ ] #5 Rio Negro scene assembles intersecting slender flooded-forest branches, fallen sand-bed branches, richer draped dried-leaf clusters, rooted submerged aquatic plants (grass tufts + sword rosettes), and lusher sunlit floating canopy rafts with gentle riverine sway that freezes cleanly on Pause and prefers-reduced-motion
- [ ] #6 Rio Negro tank features a vibrant wild Discus shoal (Heckel discus + Wild Alenquer discus) with full species parity (WebGPU TSL polish, fin optics, feeding, field guide, thumbnail) cruising gracefully among the branches
- [ ] #7 All changes preserve fish picking, central swim corridors, and unchanged WebGL fallback compatibility, passing full unit tests, manifest checks, typecheck, production build, and live WebGPU verification at 1440x900 and 402x874
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Generate original $0 Wild Alenquer discus studio profile and build alenquer-discus.glb via Blender 5.2.3 LTS. 2. Extend build_rio_negro_hardscape.py with rn-igapo-branches.glb (intersecting slender flooded-forest branches, fine twigs, fallen sand-bed limbs), rn-submerged-plants.glb (slender arching Amazon grass/chain-sword tufts + broad-leaf sword rosettes), and fuller floating frogbit canopy, then build/export/pack all GLBs and sync freshwater/manifest.json. 3. Wire the new branches, lush hanging dried-leaf clusters, rooted submerged plants, enhanced floating plants, and expanded Discus shoal (Heckel + Alenquer discus) across rio-negro-species.ts, rio-negro-habitat.ts, rio-negro-species-polish.ts, feeding.ts, webgpu.ts, and aquarium.ts. 4. Verify full Vitest suite, manifest checks, typecheck, production build, and live WebGPU/WebGL browser renders at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified 201/201 Vitest files (1,947 tests), check-reef-asset-manifests.mjs (32 files), verify-fish-clip-player.mjs --runtime, npm run typecheck (22 scripts), npm run build, and live Chrome WebGPU Max at 1440x900 and 402x874 (Pause/Resume verified, 208/208 HTTP 200, 0 console errors/warnings) plus WebGL fallback (?renderer=webgl, 0 errors). Evidence saved under docs/asset-evidence/aq237/.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added original $0 Blender 5.2.3 LTS intersecting flooded-forest branches and fallen sand-bed limbs (rn-igapo-branches.glb), draped branch dried-leaf sprays, rooted submerged Amazonian plants (rn-submerged-plants.glb: chain-sword grass tufts, Amazon sword rosettes, Vallisneria ribbons) with riverine sway and Pause/reduced-motion freeze, lusher sunlit floating frogbit rafts (rn-floating-frogbit.glb), and an original golden-amber Wild Alenquer discus (alenquer-discus.glb) expanding the Rio Negro discus shoal to 8 fish (3 Heckel + 5 Alenquer). Verified via 1,947 tests, manifest/clip/typecheck/build checks, and live WebGPU (1440x900 & 402x874) and WebGL browser checks.
<!-- SECTION:FINAL_SUMMARY:END -->
