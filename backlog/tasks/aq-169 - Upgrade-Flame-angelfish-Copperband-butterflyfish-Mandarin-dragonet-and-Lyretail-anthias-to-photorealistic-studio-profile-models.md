---
id: AQ-169
title: >-
  Upgrade Flame angelfish, Copperband butterflyfish, Mandarin dragonet, and
  Lyretail anthias to photorealistic studio-profile models
status: Done
assignee:
  - '@gemini'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 04:32'
labels:
  - modeling
  - webgpu
  - fish
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/asset-contract.md
  - docs/fish-scale-reference.md
priority: medium
type: enhancement
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Five hero swimmers (`yellow-tang`, `blue-tang`, `royal-gramma`, `banggai-cardinalfish`, `flagtail-grouper`) now use the photorealistic studio-profile Blender workflow with higher-resolution biological PBR textures and translucent 3D pectoral paddles, creating a noticeable detail gap beside the remaining legacy `splat-fish/` species. Upgrading this high-visibility quartet first narrows the realism gap across stocked tanks within a single reviewable batch.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Commit `$0` original packed `.blend` sources, exported `.glb` overrides, biological BaseColor/Normal/ORM maps, and matching `600x400` WebP thumbnails for `flame-angelfish`, `copperband-butterflyfish`, `mandarin-dragonet`, and `lyretail-anthias`.
- [x] #2 Ensure each species has authored 3D pectoral joints aligned to the WebGPU fin-ray shader, accurate proportions matching `docs/fish-scale-reference.md`, glossy eye corneas, and non-plastic matte/satin fin membranes.
- [x] #3 Preserve existing WebGL fallback models unchanged and pass `verify-fish-clip-player.mjs --runtime`, `check-reef-asset-manifests.mjs`, typecheck, tests, and production build.
- [x] #4 Verify visual quality, turn silhouettes, schooling/foraging behaviors, Pause stability, and clickable service labels on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Upgraded flame-angelfish, copperband-butterflyfish, mandarin-dragonet, and lyretail-anthias on WebGPU to original $0 11-bone 2-primitive studio-profile Blender models (fish_studio_profile_common.py + species builders) with flush translucent BLEND pectoral paddles, reconstructed flanks, dense non-faceted glossy eye domes, 1024x683 BaseColor + 603x402 Normal/ORM maps, and 600x400 orthographic WebP thumbnails. Preserved legacy WebGL splat-fish fallbacks byte-identical. Passed sync-blender-override --learn-guide, verify-fish-clip-player --runtime, check-reef-asset-manifests, typecheck, Vitest (including quartet-fish.test.ts), production build, and live Chrome WebGPU Max visual verification at 1440x900 and 402x874 with zero console errors.
<!-- SECTION:FINAL_SUMMARY:END -->
