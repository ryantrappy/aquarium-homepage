---
id: AQ-216
title: >-
  Expand Rio Negro biotope with Marbled hatchetfish, Hockeystick pencilfish,
  Flag cichlid, and sand-sifting Cupid eartheater
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 06:38'
updated_date: '2026-12-29 07:03'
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
- [x] #1 Author and persist $0 original Blender 5.2.3 LTS GLBs, packed .blend files, overrides, inspection JSONs, freshwater/manifest.json entries, and 600x400 Cycles WebP thumbnails for marbled-hatchetfish, hockeystick-pencilfish, flag-cichlid, and cupid-eartheater
- [x] #2 Implement authentic vertical stratum placement and species-specific motion cues (surface-hugging hatchetfish shoal, ~42-deg head-up oblique pencilfish hover, upper-root flag cichlid patrol, and periodic Cupid eartheater sand-sifting micro-puffs)
- [x] #3 Integrate all 4 new species into Rio Negro service mapping, ambient biotope stocking, and field-guide inspect cards without mutating saved Reef ServiceConfig[] or affecting Reef Tank/WebGL fallback
- [x] #4 Verify visually against real-world Rio Negro photography at 1440x900 and 402x874 WebGPU Max with 0 console errors and pass typecheck, manifest checks, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Generate 4 photorealistic lateral studio profiles (Carnegiella strigata, Nannostomus eques, Mesonauta insignis, Biotodoma wavrini) and sculpt/rig original zsh Blender 5.2.3 LTS GLBs + packed .blend + overrides + inspection JSONs + 600x400 Cycles WebP thumbnails + freshwater/manifest.json entries. 2. Visually QA all 4 models in Cycles against real Rio Negro photographic references and iterate until accurate. 3. Wire all 4 species into rio-negro-species.ts, fish-models.ts, webgpu.ts, and aquarium.ts with authentic vertical strata, ~42-deg head-up oblique pencilfish hover, surface hatchetfish shoaling, upper-root flag cichlid patrol, and periodic Cupid eartheater quartz sand-sifting micro-puffs. 4. Verify live WebGPU Max at 1440x900 & 402x874, WebGL fallback, typecheck, Vitest, and build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Authored 4 original zsh Blender 5.2.3 LTS Rio Negro Phase 2A species (marbled-hatchetfish, hockeystick-pencilfish, flag-cichlid, cupid-eartheater) with packed .blend sources, overrides, reef-asset-v1 inspection JSONs, freshwater/manifest.json entries (14 assets), 600x400 Cycles WebP thumbnails, and Cycles QA against real-world Amazonian references (refined Flag cichlid anal/dorsal contour after first Cycles pass). Implemented authentic vertical stratum enforcement, ~42-deg head-up oblique hover for Hockeystick pencilfish, ~11-deg canopy poise for Flag cichlid, surface waterline shoaling for Marbled hatchetfish, and periodic snout-down quartz sand-sifting dips + pale gill-winnowing micro-puffs for Cupid eartheater (rio-negro-behaviors.ts). Verified live WebGPU Max at 1440x900 (2880x1800) and 402x874 (1748x804) with 0 console errors, live field-guide inspection of Flag cichlid (Mesonauta insignis), typecheck, Vitest, manifest checks, and Nitro build.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Expanded Rio Negro blackwater biotope to 10 original zsh Blender species with Marbled hatchetfish, Hockeystick pencilfish (~42-deg oblique hover), Flag cichlid, and sand-sifting Cupid eartheater.
<!-- SECTION:FINAL_SUMMARY:END -->
