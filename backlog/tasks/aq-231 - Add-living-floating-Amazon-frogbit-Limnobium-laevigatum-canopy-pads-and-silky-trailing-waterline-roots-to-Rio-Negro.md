---
id: AQ-231
title: >-
  Add living floating Amazon frogbit (Limnobium laevigatum) canopy pads and
  silky trailing waterline roots to Rio Negro
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 01:24'
updated_date: '2026-12-30 01:32'
labels:
  - rio-negro
  - modeling
  - webgpu
  - realism
dependencies: []
priority: high
ordinal: 63000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Winning Biotope Aquarium Design Contest Rio Negro blackwater habitats rely on floating Amazonian plants (Limnobium laevigatum / frogbit) along the surface margins rather than submerged rooted plants, creating backlit translucent olive-jade pads and delicate silky pale-ivory trailing root curtains where hatchetfish and pencilfish shelter. Building an original zsh Blender 5.2.3 LTS frogbit rosette + feathery trailing-root cluster (rn-floating-frogbit.glb) and drifting 3-5 organic surface rafts across the Rio Negro waterline dramatically elevates upper-canopy realism.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author original zsh rn-floating-frogbit.glb in Blender 5.2.3 LTS (build_rio_negro_hardscape.py -- --frogbit-only) with sculpted rounded floating frogbit rosette pads (radial venation & spongy aerenchyma PBR maps) and feathery branching pale-ivory trailing water roots, saving packed rio-negro-hardscape-kit.blend, overrides/, freshwater/manifest.json (assetCount=19), and ASSET_NOTICES.md
- [x] #2 Mount natural drifting Amazon frogbit canopy rafts along the Rio Negro waterline margins in rio-negro-habitat.ts (backlit translucent olive-jade underside + sunlit silky trailing roots with gentle laminar current sway, castShadow=false, non-pickable, shaftNonOccluder=true, freezes cleanly on Pause/reduced motion, disposes cleanly on Reef switch)
- [x] #3 Add unit tests in rio-negro-habitat.test.ts covering rn-floating-frogbit manifest registration, non-pickable/shadow-free frogbit rafts, laminar sway animation & pause freeze, and clean disposal while keeping Reef Tank and WebGL fallback untouched
- [x] #4 Verify Cycles studio QA + live WebGPU Max Before/After at 1440x900 (overview + upper-canopy Follow close-up) and 402x874 mobile + Pause/Reef switch with 0 console errors and full 5-step CI verification
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add generate_frogbit_textures, build_floating_frogbit_cluster, --frogbit-only export, and Cycles underwater-angle QA render to build_rio_negro_hardscape.py. 2. Run Blender 5.2.3 LTS to build rn-floating-frogbit.glb, update freshwater/manifest.json (19 assets) & packed blend, and inspect Cycles render. 3. Wire floatingFrogbit into RIO_NEGRO_HARDSCAPE_URLS, assembleRioNegroHabitat (4-6 organic marginal rafts leaving central sunbeam open), aquarium.ts ensureRioNegroAssets, ASSET_NOTICES.md, and rio-negro-habitat.test.ts. 4. Verify live WebGPU Max QA at 1440x900 & 402x874 against real underwater Limnobium laevigatum references, iterate visually if needed, pass full CI, commit, push, and open stacked PR 2 of 3.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Authored original zsh floating Amazon frogbit (Limnobium laevigatum) canopy asset rn-floating-frogbit.glb (10,980 tris, 432,436 bytes) in Blender 5.2.3 LTS with 24-segment smooth cordate floating rosette pads, arcuate vein & spongy aerenchyma PBR maps, and silky pale-ivory trailing water-root plumes with feathery lateral barbules; saved packed rio-negro-hardscape-kit.blend, overrides/, freshwater/manifest.json (assetCount=19), and ASSET_NOTICES.md. Mounted 5 natural marginal canopy rafts on desktop (3 narrow mobile) in rio-negro-habitat.ts & aquarium.ts with backlit translucent olive-jade undersides, golden-lit trailing roots, gentle laminar sway, Pause/reduced-motion freeze, and zero picking/shadow interference. Verified Cycles studio QA + live WebGPU Max Before/After at 1440x900 (overview + upper-canopy Follow close-up with Marbled hatchetfish) and 402x874 mobile with 0 console errors plus full 5-step CI pipeline (193/193 Vitest files).
<!-- SECTION:FINAL_SUMMARY:END -->
