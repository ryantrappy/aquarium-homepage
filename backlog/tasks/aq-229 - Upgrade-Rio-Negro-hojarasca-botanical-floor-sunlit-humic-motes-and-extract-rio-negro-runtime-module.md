---
id: AQ-229
title: >-
  Upgrade Rio Negro hojarasca botanical floor, sunlit humic motes, and extract
  rio-negro-runtime module
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 00:52'
updated_date: '2026-12-30 01:02'
labels:
  - rio-negro
  - modeling
  - code-quality
  - webgpu
dependencies: []
priority: high
ordinal: 61000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Elevate the Rio Negro floor botanicals (rn-leaf-litter-kit.glb) in Blender 5.2.3 LTS with distinct Terminalia catappa/lanceolate leaf silhouettes, sculpted Amazonian seed-pod cups, branching sunken twigs, and waterworn river pebbles seated flush in the pale quartz sand; add subtle drifting sunlit humic tannin motes catching the blackwater sunbeams; and extract pure Rio Negro vertical stratum clamping, companion spawn coordinates, and actor snapshot building out of the 5,770-line aquarium.ts into a dedicated tested src/rendering/scene/rio-negro-runtime.ts module.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Rebuild rn-leaf-litter-kit.glb in Blender 5.2.3 LTS with 6 botanical meshes (broad catappa, curled mahogany, narrow lanceolate, aged peat, sculpted seed-pod/twig cluster, and waterworn river pebbles), richer venation PBR maps, packed blend, updated overrides & freshwater/manifest.json SHA-256, and flush quartz-sand seating
- [x] #2 Add subtle drifting sunlit humic tannin motes (RioNegroHumicMotes) inside rio-negro-habitat.ts using WebGPU-safe geometry that glides slowly across the central sunbeam, freezes cleanly on Pause/reduced motion, ignores raycast/shadows, and disposes cleanly on habitat switch
- [x] #3 Extract pure Rio Negro world-Y stratum bounds, companion spawn positioning, and per-frame stratum/route clamping + sand-sift actor snapshot collection out of aquarium.ts into src/rendering/scene/rio-negro-runtime.ts with comprehensive unit tests in rio-negro-runtime.test.ts
- [x] #4 Verify Cycles QA + live WebGPU Max Before/After at 1440x900 (overview + floor botanical close-up) and 402x874 mobile + Pause/Reef switch/WebGL fallback with 0 console errors and full 5-step CI verification
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect WebGPU particle rendering conventions in src/rendering/scene/. 2. Upgrade generate_leaf_textures and build_leaf_litter_kit in build_rio_negro_hardscape.py with 6 botanical assets (4 distinct leaf species/stages, sculpted hollow Amazonian seed-pod + forked twig cluster, waterworn dark river pebbles) and run Blender 5.2.3 LTS (--leaves-only or full export keeping wood intact) + Cycles QA. 3. Wire 6-mesh botanical floor distribution, flush sand seating, and WebGPU-safe RioNegroHumicMotes into rio-negro-habitat.ts. 4. Extract pure Rio Negro stratum/spawn/actor helpers from aquarium.ts into rio-negro-runtime.ts + rio-negro-runtime.test.ts. 5. Run live WebGPU Max QA at 1440x900 & 402x874, verify full CI, commit, push, and open stacked PR 4 of 4.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Upgraded rn-leaf-litter-kit.glb (1,886 tris, 568,404 bytes) in Blender 5.2.3 LTS with 6 distinct hojarasca floor botanicals (obovate Terminalia catappa, curled mahogany, slender willow-like lanceolate, aged dark peat, sculpted hollow fluted Cariniana seed-pod cups + forked twigs, and waterworn dark Rio Negro gneiss pebbles), pinnate venation & wet-pebble PBR maps, packed rio-negro-hardscape-kit.blend, synced overrides/, freshwater/manifest.json SHA-256, and ASSET_NOTICES.md. Added name-based botanical classification (immune to alphabetical GLB export ordering), flush sand seating, and WebGPU-safe drifting sunlit humic tannin motes (RioNegroHumicMotes, pauses cleanly on Pause/reduced motion, disposes cleanly on Reef switch). Extracted pure Rio Negro vertical stratum clamping, companion spawn coordinates, and sand-sift actor snapshot collection out of aquarium.ts into src/rendering/scene/rio-negro-runtime.ts with full unit coverage in rio-negro-runtime.test.ts. Verified Cycles QA + live WebGPU Max Before/After at 1440x900 (overview + floor botanical close-up), 402x874 mobile, Pause/Resume, live Reef Tank switch, and WebGL fallback with 0 console errors, plus full 5-step CI pipeline (192/192 Vitest files).
<!-- SECTION:FINAL_SUMMARY:END -->
