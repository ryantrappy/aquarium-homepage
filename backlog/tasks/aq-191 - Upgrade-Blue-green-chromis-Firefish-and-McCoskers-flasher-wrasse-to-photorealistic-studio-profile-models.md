---
id: AQ-191
title: >-
  Upgrade Blue-green chromis, Firefish, and McCosker's flasher wrasse to
  photorealistic studio-profile models
status: To Do
assignee: []
created_date: '2026-12-27 15:01'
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
- [ ] #1 Author 100% original $0 Blender models with packed textures, sculpted heads/eyes/gills, 2-primitive translucent pectoral/fin shading, and orthographic 600x400 WebP picker thumbnails for blue-green-chromis, firefish, and mccoskers-flasher-wrasse
- [ ] #2 Sync overrides, inspection JSONs, manifests, and provenance docs cleanly via the Blender override pipeline and verify with check-reef-asset-manifests.mjs and verify-fish-clip-player.mjs --runtime
- [ ] #3 Verify visual fidelity against real-world photographic references in live WebGPU Max at 1440x900 and 402x874 with zero console errors and intact WebGL fallback
- [ ] #4 Pass npm run typecheck, Vitest suite, and npm run build
<!-- AC:END -->
