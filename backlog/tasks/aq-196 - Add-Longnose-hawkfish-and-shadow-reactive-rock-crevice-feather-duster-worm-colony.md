---
id: AQ-196
title: >-
  Add Longnose hawkfish and shadow-reactive rock-crevice feather duster worm
  colony
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:05'
updated_date: '2026-12-29 05:54'
labels:
  - modeling
  - fish
  - invertebrates
  - webgpu
  - photorealism
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/reef-fish-roster.md
priority: medium
type: feature
ordinal: 35000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Perching predators like the Longnose hawkfish (Oxycirrhites typus) add striking vertical coral-crest silhouettes, while rock-mounted feather duster or Christmas tree worm crowns that snap into their calcareous tubes when fish swim overhead extend the AQ-173 shadow-flinch ecosystem directly onto the live rock.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author 100% original $0 Blender models with packed textures, animations, manifests, and WebP picker thumbnail for Longnose hawkfish and crevice-mounted feather duster / Christmas tree worms
- [x] #2 Implement coral-crest perching and hop-between-perches locomotion for Longnose hawkfish and proximity/shadow-triggered crown retraction and gradual re-extension for the tubeworm colony
- [x] #3 Verify visual fidelity against real photographic references in live WebGPU Max at 1440x900 and 402x874 with zero console errors and intact Pause/reduced-motion behavior
- [x] #4 Pass manifest checks, clip checks, npm run typecheck, Vitest, and npm run build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Author 100% original $0 Blender 5.2.3 LTS studio-profile Longnose hawkfish (Oxycirrhites typus) model, packed .blend, synced fish GLB/manifest, and 600x400 WebP thumbnail. 2. Author 100% original $0 Blender 5.2.3 LTS multi-crown calcareous-tube feather duster / Christmas tree worm colony with packed textures and synced GLB. 3. Implement coral-crest perching & hop-between-perches controller for Longnose hawkfish (hawkfish-perch.ts) and WebGPU shadow/proximity/tap-reactive crown snap-retraction & gradual unfurl for the rock-crevice tubeworm colony (feather-duster-colony.ts). 4. Register catalog/behavior/scale/docs/tests and verify in live WebGPU Max (1440x900 & 402x874) + WebGL fallback.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Authored 100% original zsh Blender 5.2.3 LTS Longnose hawkfish (Oxycirrhites typus, 10,384 tris, 11-bone rig, 600x400 WebP thumbnail) and 3-crown rock-crevice Feather Duster Worm colony (reef-feather-duster-colony, 14,910 tris, packed PBR maps, synced via --coral). Implemented coral-crest perching & parabolic hop-between-perches controller (hawkfish-perch.ts) and WebGPU-only shadow-, proximity-, and glass-tap-reactive crown snap-retraction & gradual unfurl (feather-duster-colony.ts) respecting Pause and prefers-reduced-motion. Verified manifests (32 files), clip player, typecheck, 15 Vitest suites (311/311 tests), production build, backlog doctor, and live Chrome WebGPU Max (1440x900, open vs retracted close-up, 402x874) + WebGL fallback (0 console errors).
<!-- SECTION:FINAL_SUMMARY:END -->
