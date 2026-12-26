---
id: AQ-183
title: Preserve eye gloss and soften the WebGPU scale reflections on reef fish
status: Done
assignee:
  - '@root'
created_date: '2026-12-26 19:36'
updated_date: '2026-12-26 19:43'
labels:
  - modeling
  - webgpu
  - fish
dependencies: []
priority: medium
type: enhancement
ordinal: 24000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Matched WebGPU close-ups show a hard reflective stripe across the dorsal scales and intense relief on several older fish. Some species force a single roughness on a body material that includes the eyes. Correct the renderer response to the supplied PBR textures. Original Blender art remains separate in AQ-169.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Retain the mapped corneal highlights, species markings, fin transparency and visible scale detail without the hard strip of glare in the affected models.
- [x] #2 Review matching WebGPU views in at least two orientations under identical aquarium lighting. Keep the custom tang treatment, source meshes and WebGL appearance unchanged.
- [x] #3 Add regressions for affected and unaffected materials and verify the production aquarium at both project sizes.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Trace the normal, roughness and clearcoat maps through the WebGPU converter and inspect the shipped material ranges.
2. Compare restrained normal and surface responses under the same camera, pose and lighting. Limit the correction to the affected body materials.
3. Check authored eye roughness, fin translucency and bright markings, then verify the tank at both project sizes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Measured the embedded PNG maps. The older atlases encode a roughness near 0.035 at the cornea and around 0.45 on the flank. Five species applied constant body roughness, and the other seven significantly compressed the mapped response. The WebGPU conversion retains this variation and scales only the steep relief and reflectivity on the body. Compared all 17 swimmers at 0.2 s broadside and 0.94 s turning, at 1440×900 with a fixed camera. See docs/asset-evidence/aq183/webgpu-fish-reflections.jpg. On the 760×550 CSS crop inside the broadside capture, p99 Rec. 709 weighted RGB fell from 212.3 to 171.8 for flame angelfish (308,192 to 460,235) and from 214.3 to 194.2 on copperband (309,193 to 431,232).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-26 19:43
---
Root review. The scales retained visible texture on turns and the eyes and pectorals remained distinct. All 1,473 tests in 135 files, typecheck and build passed. One concurrent stress run timed out waiting for a stable Pause button during two Chrome captures and the test suite. The isolated production runs passed on WebGPU Max at 1440×900 and 402×874 with the full demo, 47 GLBs, no browser errors, Pause, Resume, Enter activation and inspection reset. No WebGL or source-art changes.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Preserve authored eye and skin roughness on twelve WebGPU fish. Applied restrained scale normal strength and highlights without modifying the underlying textures. Covered both WebGPU shading passes and exclusion of the five studio fish, separate eyes and fins.
<!-- SECTION:FINAL_SUMMARY:END -->
