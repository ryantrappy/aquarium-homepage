---
id: AQ-191
title: >-
  Upgrade Blue-green chromis, Firefish, and McCosker's flasher wrasse to
  photorealistic studio-profile models
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:01'
updated_date: '2026-12-29 01:35'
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
ordinal: 30000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Blue-green chromis, Firefish, and McCosker's flasher wrasse still use legacy splat-fish meshes while the hero and quartet species now use sculpted, translucent-fin studio-profile Blender models. Upgrading these three pelagic and darting swimmers brings their silhouettes, eye/gill anatomy, and PBR fin shading up to the AQ-168/AQ-169 visual bar on WebGPU without regressing WebGL fallback.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author 100% original $0 Blender models with packed textures, sculpted heads/eyes/gills, 2-primitive translucent pectoral/fin shading, and orthographic 600x400 WebP picker thumbnails for blue-green-chromis, firefish, and mccoskers-flasher-wrasse
- [x] #2 Sync overrides, inspection JSONs, manifests, and provenance docs cleanly via the Blender override pipeline and verify with check-reef-asset-manifests.mjs and verify-fish-clip-player.mjs --runtime
- [x] #3 Verify visual fidelity against real-world photographic references in live WebGPU Max at 1440x900 and 402x874 with zero console errors and intact WebGL fallback
- [x] #4 Pass npm run typecheck, Vitest suite, and npm run build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Archive project-original 3:2 studio lateral profiles for blue-green-chromis, firefish, and mccoskers-flasher-wrasse under docs/asset-evidence/aq191/originals/ and record provenance in docs/fish-art-provenance.json. 2. Author Blender 5.2.3 LTS studio-profile builders using fish_studio_profile_common.py to generate packed .blend, overrides/*.glb, src/rendering/assets/fish/*.glb, 600x400 Cycles studio WebP thumbnails, inspection JSONs, and Cycles profile/closeup/turnaround renders for visual QA. 3. Wire WebGPU modelUrls to src/rendering/assets/fish/*.glb while keeping WebGL webglFallbackModels pointed at src/rendering/assets/splat-fish/*.glb unchanged, update fish-scale/ASSET_NOTICES/docs, and verify check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, Vitest, build, and live WebGPU Max Before/After at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Upgraded blue-green-chromis, firefish, and mccoskers-flasher-wrasse to 100% original zsh Blender 5.2.3 LTS studio-profile WebGPU models (11-joint rigged, 2-primitive translucent pectorals over reconstructed flanks, convex glossy eyes, sculpted jaws/opercula, 1024x683 JPEG BaseColor + 603x402 PNG Normal/ORM, 600x400 Cycles WebP thumbnails). Preserved legacy splat-fish GLBs unchanged in webglFallbackModels for WebGL compatibility. Verified via check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, 7 Vitest suites (142/142), npm run build, backlog doctor, and live Chrome WebGPU Max (1440x900 + close-up + 402x874) and WebGL fallback with 0 console errors.
<!-- SECTION:FINAL_SUMMARY:END -->
