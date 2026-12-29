---
id: AQ-216
title: >-
  Expand Rio Negro biotope with Marbled hatchetfish, Hockeystick pencilfish,
  Flag cichlid, and sand-sifting Cupid eartheater
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-29 06:38'
labels:
  - feature
  - habitat
  - webgpu
  - modeling
dependencies:
  - AQ-211
priority: high
type: feature
ordinal: 53000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Deliver Phase 2A of the Rio Negro blackwater roster (docs/rio-negro-freshwater-plan.md) by authoring 4 original $0 Blender 5.2.3 LTS species filling the surface canopy, upper hanging-root, and benthic sand-sifting strata: Marbled hatchetfish (Carnegiella strigata), Hockeystick pencilfish (Nannostomus eques) with ~42-degree head-up oblique hover, Festivum / Flag cichlid (Mesonauta insignis), and Cupid eartheater (Biotodoma wavrini) with quartz sand-sifting puffs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Author and persist $0 original Blender 5.2.3 LTS GLBs, packed .blend files, overrides, inspection JSONs, freshwater/manifest.json entries, and 600x400 Cycles WebP thumbnails for marbled-hatchetfish, hockeystick-pencilfish, flag-cichlid, and cupid-eartheater
- [ ] #2 Implement authentic vertical stratum placement and species-specific motion cues (surface-hugging hatchetfish shoal, ~42-deg head-up oblique pencilfish hover, upper-root flag cichlid patrol, and periodic Cupid eartheater sand-sifting micro-puffs)
- [ ] #3 Integrate all 4 new species into Rio Negro service mapping, ambient biotope stocking, and field-guide inspect cards without mutating saved Reef ServiceConfig[] or affecting Reef Tank/WebGL fallback
- [ ] #4 Verify visually against real-world Rio Negro photography at 1440x900 and 402x874 WebGPU Max with 0 console errors and pass typecheck, manifest checks, Vitest, and build
<!-- AC:END -->
