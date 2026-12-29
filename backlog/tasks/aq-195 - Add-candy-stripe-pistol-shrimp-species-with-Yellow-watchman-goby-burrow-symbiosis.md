---
id: AQ-195
title: >-
  Add candy-stripe pistol shrimp species with Yellow watchman goby burrow
  symbiosis
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:05'
updated_date: '2026-12-29 05:33'
labels:
  - modeling
  - invertebrates
  - behavior
  - webgpu
  - photorealism
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/fish-behavior-design.md
priority: high
type: feature
ordinal: 34000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
One of the most iconic sights in a real reef aquarium is a candy-stripe pistol shrimp (Alpheus randalli) bulldozing tiny puffs of aragonite sand out of a rock-base burrow while a Yellow watchman goby stands sentinel at the entrance. Adding this $0 original species and symbiotic pairing brings vibrant benthic storytelling to the sand bed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author a 100% original $0 Blender model with packed textures, rigging/clip, synced manifest, and orthographic 600x400 WebP thumbnail for candy-stripe pistol shrimp
- [x] #2 Implement rock-edge burrow sand-bulldozing animation with subtle settling aragonite sand puffs and coordinated sentinel pairing when a Yellow watchman goby is present in the tank
- [x] #3 Support click-to-inspect Field Guide, Pause freeze, reduced motion, and zero mesh/sand clipping at 1440x900 and 402x874 on WebGPU Max
- [x] #4 Pass manifest verification, clip verification, npm run typecheck, Vitest, and npm run build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Author 100% original zsh Blender 5.2.3 LTS candy-stripe pistol shrimp (Alpheus randalli) model via invertebrate_common.py (red-and-white banded carapace & somites, asymmetric oversized snapping claw, walking legs, long banded antennae, 13-bone bulldozing rig & clip, 600x400 Cycles WebP thumbnail) and sync invertebrates manifest & provenance. 2. Register candy-stripe-pistol-shrimp in catalog, behavior, fish-scale, Field Guide, and reef-fish-roster docs. 3. Implement rock-edge burrow sand-bulldozing controller (pistol-shrimp-symbiosis.ts) with settling aragonite sand puff particles and coordinated Yellow watchman goby sentinel pairing at the burrow entrance, respecting Pause and prefers-reduced-motion. 4. Verify manifests, clip player, typecheck, Vitest, build, and live WebGPU Max Before/After at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Authored 100% original zsh Blender 5.2.3 LTS Candy-Stripe Pistol Shrimp (Alpheus randalli) model, packed .blend + textures, 13-bone bulldozing rig/clip, synced invertebrates manifest, and 600x400 transparent Cycles WebP thumbnail. Wired rock-edge sand-bulldozing burrow mound (feathered cavern recess, sculpted aragonite berm, crushed coral-rubble chips), settling aragonite sand puffs, and coordinated Yellow watchman goby sentinel pairing with Pause/reduced-motion/glass-tap support. Verified manifests (32 files), clip player, typecheck, 13 Vitest suites (237/237 tests), production build, backlog doctor, and live WebGPU Max (1440x900, close-up, 402x874) + WebGL fallback (0 console errors).
<!-- SECTION:FINAL_SUMMARY:END -->
