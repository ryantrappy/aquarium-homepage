---
id: AQ-195
title: >-
  Add candy-stripe pistol shrimp species with Yellow watchman goby burrow
  symbiosis
status: To Do
assignee: []
created_date: '2026-12-27 15:05'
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
- [ ] #1 Author a 100% original $0 Blender model with packed textures, rigging/clip, synced manifest, and orthographic 600x400 WebP thumbnail for candy-stripe pistol shrimp
- [ ] #2 Implement rock-edge burrow sand-bulldozing animation with subtle settling aragonite sand puffs and coordinated sentinel pairing when a Yellow watchman goby is present in the tank
- [ ] #3 Support click-to-inspect Field Guide, Pause freeze, reduced motion, and zero mesh/sand clipping at 1440x900 and 402x874 on WebGPU Max
- [ ] #4 Pass manifest verification, clip verification, npm run typecheck, Vitest, and npm run build
<!-- AC:END -->
