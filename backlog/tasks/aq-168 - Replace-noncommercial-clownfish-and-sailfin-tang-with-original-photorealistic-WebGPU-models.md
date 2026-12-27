---
id: AQ-168
title: >-
  Replace noncommercial clownfish and sailfin tang with original photorealistic
  WebGPU models
status: Done
assignee: []
created_date: '2026-12-26 16:35'
updated_date: '2026-12-27 04:11'
labels:
  - modeling
  - webgpu
  - fish
  - licensing
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/asset-contract.md
  - src/rendering/proof/ASSET_NOTICES.md
priority: high
type: enhancement
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In `src/rendering/scene/aquarium.ts`, `ocellaris-clownfish` and `desjardins-sailfin-tang` remain the last runtime species mapped to `CC-BY-NC-4.0` Sketchfab study copies under `download_testing_copies/`, which fall outside the project $0 CC0/CC-BY-4.0/original asset policy and lag behind the photorealistic 2-part translucent-pectoral Blender pipeline used for the hero tangs, gramma, cardinalfish, and grouper. Replacing both closes the final license compliance gap while upgrading two flagship reef species.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author original $0 Blender models, packed `.blend` sources, 11-bone rigs, separate translucent 3D pectoral fins, biological PBR maps, and orthographic `600x400` WebP thumbnails for both `ocellaris-clownfish` and `desjardins-sailfin-tang`.
- [x] #2 Update WebGPU runtime mappings so neither species references `download_testing_copies/`, while preserving anemone hosting (`ocellaris-clownfish`), mobile pitch bounds (`desjardins-sailfin-tang`), and the unchanged WebGL compatibility fallback.
- [x] #3 Sync overrides and manifests via `node scripts/sync-blender-override.mjs --learn-guide`, update `ASSET_NOTICES.md` and `docs/photorealism-reference.md`, and pass clip-player, manifest, typecheck, test, and build checks.
- [x] #4 Verify anatomy, pectoral stroke anchoring, service links, and Pause stability on WebGPU at `1440x900` and `402x874`.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Port and fix Ocellaris clownfish (ocellaris-clownfish) studio-profile Blender workflow from PR #112 onto feat/aq168-original-clownfish-sailfin, resolving both AQ-70.9.1 defects: (a) eliminate the bright ventral crescent and root clipping on the near pectoral fin via flank-matched root attachment, clean dark-margined pectoral UV island, and pigment-gated fin rim optics; (b) reconstruct a C1-continuous middle white bar and smooth dark outline under the pectoral fin with zero notch. 2. Archive the zsh project-original Desjardins sailfin tang studio profile to docs/asset-evidence/aq168/originals/desjardins-sailfin-tang.png and author a full 11-bone, 2-primitive translucent-pectoral Blender builder (build_fish_desjardins_sailfin_tang.py) with reconstructed striped flank, tall scalloped dorsal/anal sails, glossy eye, scalpel spine, PBR maps, and 600x400 orthographic WebP thumbnail. 3. Visually verify Cycles close-up renders (profile, 3/4 head/pectoral, stroke frames, top-down) for both species against real-world reference photos. 4. Wire WebGPU runtime URLs, authored-socket pectoral gaits, fin optics, species polish, fish-scale metrics, and unchanged WebGL fallback mappings while preserving clownfish anemone hosting and sailfin mobile pitch bounds. 5. Sync overrides/manifests, update provenance/ASSET_NOTICES/photorealism-reference, and pass clip-player, manifest, typecheck, full vitest, build, and git diff checks.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Replaced both CC-BY-NC-4.0 Sketchfab testing copies (ocellaris-clownfish and desjardins-sailfin-tang) on WebGPU with 100% original $0 Blender 5.2.3 LTS sculpted 11-bone 2-primitive translucent-pectoral models, biological PBR maps, and 600x400 orthographic WebP thumbnails. Fixed both AQ-70.9.1 clownfish defects (flush dark-rimmed pectoral fin with zero bright ventral crescent; unbroken smooth dark middle-bar outline) and sculpted a detailed Zebrasoma desjardinii with tall striped sails, golden belly spots, glossy eye cornea, and flush rayed pectoral paddle. Preserved legacy WebGL fallbacks unchanged, updated ASSET_NOTICES.md, docs/photorealism-reference.md, docs/fish-art-provenance.json, and learned-shape-guide.json, passed verify-fish-clip-player, check-reef-asset-manifests, typecheck, Vitest, build, and live Chrome WebGPU Max visual review at 1440x900 and 402x874 against Wikimedia Commons references.
<!-- SECTION:FINAL_SUMMARY:END -->
