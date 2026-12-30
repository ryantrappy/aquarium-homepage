---
id: AQ-228
title: >-
  Overhaul Rio Negro igapo hardscape with gnarled fluted buttresses, branching
  galhada twigs, organic hanging roots, and deep-forest background silhouettes
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 00:36'
updated_date: '2026-12-30 00:50'
labels:
  - rio-negro
  - modeling
  - webgpu
dependencies: []
priority: high
type: enhancement
ordinal: 60000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compared against real-world Biotope Aquarium Design Contest Rio Negro igapo photography, the current Rio Negro hardscape reads as smooth low-poly cylinders with sparse branching, a flat row of vertical hanging strands, an empty back-wall seam, and marine-tinted specular sheen on close-ups. Rebuilding the hardscape kit in Blender 5.2.3 LTS with deeply fluted gnarled bark, multi-tier branching galhada twigs, clustered fibrous hanging roots, a distant flooded-forest background silhouette layer, and matte wet-bark envMap control dramatically elevates Rio Negro photorealism.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Rebuild rn-buttress-root-left.glb, rn-galhada-branch-right.glb, and rn-surface-root-curtain.glb in Blender 5.2.3 LTS with gnarled organic curves, deep buttress fluting, multi-tier branching twigs, clustered tapering hanging rootlets, high-relief weathered bark PBR maps, and packed rio-negro-hardscape-kit.blend
- [x] #2 Add original rn-background-forest.glb distant flooded-forest tree silhouettes receding into the rear blackwater depth mist (non-pickable, castShadow=false) and suppress marine envMap teal sheen on Rio Negro wood materials
- [x] #3 Update freshwater/manifest.json (accurate assetCount & SHA-256), overrides/, ASSET_NOTICES.md, rio-negro-habitat.ts, and aquarium.ts while preserving Reef Tank and WebGL fallback unchanged
- [x] #4 Compare Cycles & live WebGPU Max Before/After at 1440x900 (overview + Follow close-up) and 402x874 against real Rio Negro igapo references with 0 console errors and pass full CI verification
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Overhaul build_rio_negro_hardscape.py in Blender 5.2.3 LTS: deep weathered bark PBR maps (matte wet roughness 0.68-0.94), organic crooked gnarled spline sweeps with root-collar flaring and deep buttress fluting, rich multi-tier branching twigs on buttressLeft and galhadaRight, organic clustered multi-depth branching hanging roots on surfaceCurtain, and a new rn-background-forest.glb distant flooded-forest tree silhouette layer. 2. Run Blender 5.2.3 LTS to build, export GLBs to freshwater/ & overrides/, save packed rio-negro-hardscape-kit.blend, and inspect Cycles QA render. 3. Wire backgroundForest and low-envMapIntensity wet-bark grading into rio-negro-habitat.ts, aquarium.ts, freshwater/manifest.json (assetCount=18), and ASSET_NOTICES.md. 4. Inspect live WebGPU Max overview, Follow close-up, and 402x874 mobile against BADC Rio Negro igapo references, iterate visually if needed, verify full CI, and ship stacked PR.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Rebuilt Rio Negro igapo hardscape in Blender 5.2.3 LTS (build_rio_negro_hardscape.py) with high-relief cracked wet-bark PBR maps, fluted buttress trunk + 18+ twigs (rn-buttress-root-left.glb, 8,816 tris), crooked fallen galhada crown + 22+ twigs (rn-galhada-branch-right.glb, 6,478 tris), 5 clustered aerial hanging root drapes (rn-surface-root-curtain.glb, 8,370 tris), and new distant flooded-forest trunks veiled in Beer-Lambert amber haze (rn-background-forest.glb, 3,354 tris, non-pickable, castShadow=false). Suppressed marine PMREM teal glare on Rio Negro wood/leaves (envMapIntensity <= 0.22, matte roughness >= 0.72), updated packed rio-negro-hardscape-kit.blend, overrides/, freshwater/manifest.json (assetCount=18), ASSET_NOTICES.md, and unit tests. Verified Cycles QA + live WebGPU Max Before/After at 1440x900 (overview + Follow bark close-up), 402x874 mobile, Reef Tank, and WebGL fallback with 0 console errors, plus full 5-step CI pipeline (191/191 Vitest files).
<!-- SECTION:FINAL_SUMMARY:END -->
