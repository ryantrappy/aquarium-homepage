---
id: AQ-221
title: Restore depth and reflected light behind the WebGPU reef
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 13:46'
updated_date: '2026-12-29 22:19'
labels:
  - webgpu
  - reef
  - lighting
dependencies: []
references:
  - 'https://commons.wikimedia.org/wiki/File:Reef_Aquarium.jpg'
  - docs/more-realistic-reef-guide.png
documentation:
  - AGENT_TASKS.md
type: enhancement
ordinal: 52000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compared with front-on mixed reef photographs, the rear water fades to a near-black void below the arch and even the lighter areas have almost no red channel. The owner wants the reef tank alone brought closer to a photograph, in focused PRs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Daylight shows a connected blue water column through the arch, a brighter broken reflection from the substrate and graduated LED illumination without obscuring the silhouette.
- [x] #2 Matched WebGPU frames at 1440×900 and 402×874 show reduced clipping and preserve the three-bank lighting and sharp focus.
- [x] #3 Lighting modes and Pause remain functional. The freshwater preset and WebGL appearance are unchanged. Typecheck, tests and build pass.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Compare frozen native WebGPU frames against the Berlin, Karner and Xiaoxi aquariums.
2. Restore reef-only indirect backlight and substrate return on the existing back pane, with the wave field and photoperiod controlling the response. Preserve other habitats and the WebGL path.
3. Review matched stills and production motion, measure the water patch histogram, verify regression tests, typecheck and build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review rejected the first broad fill for a dark floor seam, and the next projection for periodic stripes. A world-space return now follows the four surface waves with irregular intensity under the three LED banks. A restrained reef-only contact term joins the vertical pane to the sand. Matched camera uses seed 24301, 0.25 s, no fish or labels, same Max 2× WebGPU display on each side. The comparison is isolated from the normal five-link production checks.

Root verified the matched daylight frames after updating to 3033cae. The fixed 88×44 patch at (700,590) in the 1440×900 view rose from 0.070 to 0.245 mean display luma. Full-frame red ≤2 fell from 19.60% to 2.91% on laptop and 27.13% to 2.15% on phone. Actinic and sunset, a later wave phase, Standard and Max reviewed. The separate Rio Negro frame differed in 159 of 5,184,000 pixels by at most 7/255. Production Max at both sizes, Standard on laptop and WebGL on phone exposed all five links, held on Pause, resumed and showed no console errors. Typecheck, build, 32 manifest files, runtime clips and all 1,825 tests passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Restored indirect light through the WebGPU reef arch. Matched laptop and phone frames are under docs/asset-evidence/aq221. Other habitats, models and the WebGL renderer retain their previous appearance. No deployment.
<!-- SECTION:FINAL_SUMMARY:END -->
