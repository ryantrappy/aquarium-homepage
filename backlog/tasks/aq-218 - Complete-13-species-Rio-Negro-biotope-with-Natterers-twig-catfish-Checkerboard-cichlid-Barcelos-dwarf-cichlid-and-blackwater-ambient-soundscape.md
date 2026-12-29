---
id: AQ-218
title: >-
  Complete 13-species Rio Negro biotope with Natterer's twig catfish,
  Checkerboard cichlid, Barcelos dwarf cichlid, and blackwater ambient
  soundscape
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 06:39'
updated_date: '2026-12-29 14:01'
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
- [x] #1 Author and persist $0 original Blender 5.2.3 LTS models, packed .blend, overrides, manifest entries, and 600x400 WebP thumbnails for natterers-twig-catfish, checkerboard-cichlid, and rio-negro-dwarf-cichlid (completing all 13/13 Rio Negro plan species)
- [x] #2 Wire species strata, diagonal branch wood-clinging pose for Farlowella, leaf-margin dwarf cichlid patrols, and field-guide inspection without mutating saved Reef services
- [x] #3 Adapt the opt-in procedural Web Audio engine (reef-audio.ts) to switch seamlessly between reef filtration/micro-bubble ambience and calm Rio Negro laminar stream & gentle canopy drips while staying strictly off by default
- [x] #4 Verify live WebGPU Max at 1440x900 and 402x874 with 0 console errors and pass typecheck, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Research real-world photography for Farlowella nattereri (Natterer's twig catfish), Dicrossus filamentosus (Checkerboard cichlid), and Apistogramma paucisquamis (Rio Negro dwarf cichlid) and generate studio lateral profiles. 2. Sculpt, rig (11 joints), animate, and persist 3 original $0 Blender 5.2.3 LTS models (packed .blend, overrides, inspection JSONs, freshwater/manifest.json 17 assets, 600x400 Cycles WebP thumbnails). 3. Wire into rio-negro-species.ts, rio-negro-behaviors.ts (diagonal branch clinging for Farlowella, leaf-litter dwarf cichlid patrols), webgpu.ts, and aquarium.ts. 4. Adapt src/lib/reef-audio.ts (+ tests and routes/index.tsx wiring) for habitat-aware laminar blackwater stream & gentle canopy drips in Rio Negro mode while staying strictly off by default. 5. Verify live WebGPU Max (1440x900 & 402x874), WebGL fallback, typecheck, Vitest, manifests, and build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Authored and persisted final 3 original $0 Blender 5.2.3 LTS Rio Negro blackwater species (natterers-twig-catfish: 9,008 tris; checkerboard-cichlid: 8,320 tris; rio-negro-dwarf-cichlid: 8,404 tris — completing all 13/13 species in docs/rio-negro-freshwater-plan.md), refined caudal-peduncle root join on both dwarf cichlids after Cycles QA, updated freshwater/manifest.json (17 assets), wired diagonal wood-clinging pose for Farlowella and leaf-litter inspection poise for dwarf cichlids, and adapted opt-in procedural Web Audio (src/lib/reef-audio.ts, src/routes/index.tsx) to crossfade between marine reef filtration/micro-bubbles and calm Rio Negro laminar stream & overhanging canopy drips while staying strictly off by default. Verified typecheck, scripts:check, check-reef-asset-manifests, targeted + lifecycle + audio Vitest (106/106 tests), production build, and live WebGPU Max (1440x900 & 402x874) + WebGL fallback (0 console errors).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Completed all 13/13 Rio Negro blackwater species with original $0 Blender 5.2.3 LTS Farlowella nattereri, Dicrossus filamentosus, and Apistogramma paucisquamis models, species-authentic wood-clinging and leaf-litter behaviors, and habitat-aware procedural Web Audio soundscape.
<!-- SECTION:FINAL_SUMMARY:END -->
