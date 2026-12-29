---
id: AQ-218
title: >-
  Complete 13-species Rio Negro biotope with Natterer's twig catfish,
  Checkerboard cichlid, Barcelos dwarf cichlid, and blackwater ambient
  soundscape
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-29 06:39'
updated_date: '2026-12-29 06:40'
labels:
  - feature
  - habitat
  - webgpu
  - modeling
  - audio
dependencies:
  - AQ-216
priority: medium
type: feature
ordinal: 55000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Complete Phase 2B of the 13-species Rio Negro freshwater plan (docs/rio-negro-freshwater-plan.md) by authoring the final 3 $0 original Blender species — Natterer's twig catfish (Farlowella nattereri) camouflaged along diagonal driftwood limbs, Checkerboard cichlid (Dicrossus filamentosus) over leaf-litter margins, and Barcelos dwarf cichlid (Apistogramma paucisquamis) near the left root cave — and adapting the opt-in procedural Web Audio soundscape to a calm flooded-forest blackwater stream when Rio Negro mode is active.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Author and persist $0 original Blender 5.2.3 LTS models, packed .blend, overrides, manifest entries, and 600x400 WebP thumbnails for natterers-twig-catfish, checkerboard-cichlid, and rio-negro-dwarf-cichlid (completing all 13/13 Rio Negro plan species)
- [ ] #2 Wire species strata, diagonal branch wood-clinging pose for Farlowella, leaf-margin dwarf cichlid patrols, and field-guide inspection without mutating saved Reef services
- [ ] #3 Adapt the opt-in procedural Web Audio engine (reef-audio.ts) to switch seamlessly between reef filtration/micro-bubble ambience and calm Rio Negro laminar stream & gentle canopy drips while staying strictly off by default
- [ ] #4 Verify live WebGPU Max at 1440x900 and 402x874 with 0 console errors and pass typecheck, Vitest, and build
<!-- AC:END -->
