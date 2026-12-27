---
id: AQ-192
title: >-
  Upgrade Yellow watchman goby, Tailspot blenny, and Six-line wrasse to
  photorealistic studio-profile models
status: To Do
assignee: []
created_date: '2026-12-27 15:04'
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
- [ ] #1 Author 100% original $0 Blender models with packed textures, sculpted heads/eyes/gills, translucent fin rays/membranes, and orthographic 600x400 WebP thumbnails for yellow-watchman-goby, tailspot-blenny, and six-line-wrasse
- [ ] #2 Sync overrides, inspection JSONs, manifests, and provenance docs cleanly and pass check-reef-asset-manifests.mjs and verify-fish-clip-player.mjs --runtime
- [ ] #3 Verify visual fidelity against real-world photographic references in live WebGPU Max at 1440x900 and 402x874 with zero console errors and intact WebGL fallback
- [ ] #4 Pass npm run typecheck, Vitest suite, and npm run build
<!-- AC:END -->
