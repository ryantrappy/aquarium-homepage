---
id: AQ-192
title: >-
  Upgrade Yellow watchman goby, Tailspot blenny, and Six-line wrasse to
  photorealistic studio-profile models
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:04'
updated_date: '2026-12-29 01:47'
labels:
  - modeling
  - fish
  - webgpu
  - photorealism
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/reef-fish-roster.md
priority: high
type: enhancement
ordinal: 31000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Yellow watchman goby, Tailspot blenny, and Six-line wrasse are the final three fish species still relying on legacy splat-fish geometry. Rebuilding them to the AQ-168/AQ-169 photorealistic studio-profile Blender standard completes full photorealistic parity across all 19 reef fish species.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author 100% original $0 Blender models with packed textures, sculpted heads/eyes/gills, translucent fin rays/membranes, and orthographic 600x400 WebP thumbnails for yellow-watchman-goby, tailspot-blenny, and six-line-wrasse
- [x] #2 Sync overrides, inspection JSONs, manifests, and provenance docs cleanly and pass check-reef-asset-manifests.mjs and verify-fish-clip-player.mjs --runtime
- [x] #3 Verify visual fidelity against real-world photographic references in live WebGPU Max at 1440x900 and 402x874 with zero console errors and intact WebGL fallback
- [x] #4 Pass npm run typecheck, Vitest suite, and npm run build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Archive project-original 3:2 RGBA studio lateral profiles for yellow-watchman-goby, tailspot-blenny, and six-line-wrasse under docs/asset-evidence/aq192/originals/. 2. Author Blender 5.2.3 LTS studio-profile builders via fish_studio_profile_common.py to generate packed .blend, overrides/*.glb, src/rendering/assets/fish/*.glb, 600x400 Cycles studio WebP thumbnails, inspection JSONs, and Cycles QA renders. 3. Wire WebGPU modelUrls, pectoral optics/gaits, species polish, fish-scale, and provenance docs while keeping legacy splat-fish/*.glb byte-identical in webglFallbackModels; verify manifests, clip player, typecheck, Vitest, build, and live WebGPU Max Before/After at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Upgraded yellow-watchman-goby, tailspot-blenny, and six-line-wrasse to 100% original zsh Blender 5.2.3 LTS studio-profile WebGPU models (11-joint rigged, 2-primitive translucent pectorals over reconstructed flanks, convex glossy eyes, sculpted jaws/opercula, 1024x683 JPEG BaseColor + 603x402 PNG Normal/ORM, 600x400 Cycles WebP thumbnails), completing photorealistic studio-profile parity across all 19 reef fish species. Preserved legacy splat-fish GLBs byte-identical in webglFallbackModels for WebGL fallback. Verified via check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, 9 Vitest suites, npm run build, backlog doctor, and live Chrome WebGPU Max (1440x900 + close-up + 402x874) and WebGL fallback with 0 console errors.
<!-- SECTION:FINAL_SUMMARY:END -->
