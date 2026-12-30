---
id: AQ-232
title: >-
  Add wood-fork snagged leaves, feathered humic mulm bedding, and dappled canopy
  sunbeam contrast to Rio Negro
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 01:33'
updated_date: '2026-12-30 01:42'
labels:
  - rio-negro
  - webgpu
  - realism
dependencies: []
priority: high
ordinal: 64000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Complete the Rio Negro blackwater biotope photorealism pass with three high-impact natural riverine cues highlighted in BADC winning biotopes: (1) fallen broadleaf litter snagged organically across submerged root elbows and galhada forks with gentle laminar water flutter, (2) terrain-conforming feathered dark organic humic mulm/silt patches grounding the root-base leaf pockets into the pale quartz silica sand without obscuring the sunlit central clearing, and (3) heightened golden canopy-gap sunbeam and chiaroscuro contrast in rio-negro-optics.ts.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add RioNegroSnaggedLeaves instanced mesh in rio-negro-habitat.ts draping fallen catappa/mahogany leaves across measured left buttress and right galhada branch forks with subtle laminar current flutter that freezes on Pause/reduced motion and ignores raycast/shadows
- [x] #2 Add terrain-conforming procedural feathered dark organic humic mulm bedding patches (RioNegroHumicDetritus, RGBA soft-cloud DataTexture, polygonOffset, depthWrite=false, non-pickable) nestled beneath the root-base leaf-litter accumulation pockets while keeping the central sunlit quartz sand clearing crisp and open
- [x] #3 Refine Rio Negro daylight canopy-gap sunbeam and chiaroscuro contrast in rio-negro-optics.ts (richer central golden god-rays, deeper peripheral tea shadows, zero marine blue or biofluorescence) while keeping all optics tests green
- [x] #4 Verify live WebGPU Max Before/After at 1440x900 (overview + floor mulm/snagged-leaf close-up) and 402x874 mobile + Pause/Reef switch/WebGL fallback with 0 console errors and full 5-step CI verification
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect rio-negro-optics.test.ts and exact branch-fork coordinates from build_rio_negro_hardscape.py. 2. Implement createHumicMulmTexture, terrain-conforming RioNegroHumicDetritus patches, and wood-fork RioNegroSnaggedLeaves in rio-negro-habitat.ts with clean disposal. 3. Refine Rio Negro daylight canopy sunbeam and chiaroscuro contrast in rio-negro-optics.ts. 4. Expand rio-negro-habitat.test.ts & run live WebGPU Max QA at 1440x900 & 402x874, pass full CI, commit, push, and open stacked PR 3 of 3.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added 12 submerged wood-fork snagged fallen broadleaves (RioNegroSnaggedLeavesLeft / RioNegroSnaggedLeavesRight parented to exact buttress & galhada branch elbows with gentle laminar current flutter and Pause/reduced-motion freeze), terrain-conforming feathered dark organic humic mulm bedding patches (RioNegroHumicDetritus with procedural RGBA DataTexture, polygonOffset, depthWrite=false, and clean disposal) beneath root-base leaf pockets while keeping the sunlit central quartz clearing open, and enhanced Rio Negro daylight canopy-gap sunbeam & chiaroscuro contrast in rio-negro-optics.ts. Verified live WebGPU Max Before/After at 1440x900 (overview + Heckel discus/mulm/snag close-up), 402x874 mobile, Pause/Resume, live Reef Tank switch, and WebGL fallback with 0 console errors plus full 5-step CI pipeline (193/193 Vitest files).
<!-- SECTION:FINAL_SUMMARY:END -->
