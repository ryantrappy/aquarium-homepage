---
id: AQ-233
title: >-
  Let the WebGPU rose anemone spread, curl and transmit light through its
  tentacles
status: Done
assignee:
  - '@root'
created_date: '2026-12-31 13:26'
updated_date: '2026-12-31 13:41'
labels:
  - webgpu
  - corals
  - behavior
  - modeling
dependencies: []
documentation:
  - docs/photorealism-reference.md
priority: high
type: enhancement
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The rose host reads as a uniform dome of thick, similarly lit bulbs next to the clam. The project guide shows uneven sweeping fans with translucent stems. Compare the current host and the closed PR 196 while preserving the actual clownfish habitat.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Give the mounted rose colony distinct curved and tapered tentacles with varying inflation, a sheltered center and occupied roots on both compact and full geometry. Keep crown separation, stable attachment, and the host clearance contract.
- [x] #2 Use the live water flow and lighting to make the rose tissue and pale tips respond to their exposure and neighbors. Maintain clownfish deflection, feeding and night response.
- [x] #3 Compare native WebGPU at both project sizes across lighting and motion, validate real host access, Pause and fallback behavior, and keep authored assets unchanged.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Measure the working crown and current motion. Vary the reach, bend and swelling of the existing strands, keep the oral disc and rooted contact, and tune the transmitted light. Recheck the assembly and reef visibility, strand and host tests, native Max and compact Standard captures and production controls. Preserve source GLBs and WebGL, review in a separate PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The host now has 457 separately spaced crowns on both detail levels. Each stem follows its own bend and ends in a variable swelling. The downstream roll and contact sample share the flow and feeding uniforms. The existing visibility bake was refreshed for the WebGPU assembly only. Artwork and fallback materials are untouched. Backlog allocated AQ-233 on this branch. The previous scenic-view commit used that string without a tracked task. Evidence is isolated at docs/asset-evidence/rose-host-current/.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-31 13:41
---
Root review found that the first pass evaluated clownfish pressure at resting tip centers. Fixed the contact location to track flow and feeding motion, reserved roll displacement inside the existing sway margin, and replaced the old rose-color assertion in the Montipora test with the actual ivory rim. The two detail meshes match at all tips with ≥0.02149 local spacing. Native Max on Apple Metal showed the default YouTube clownfish reaching a slot weight above 0.9999, with no forced swim path or custom pose. See the fixed-step host-visit.webp close-up. Reviewed 1440×900 and 402×874, Standard and Max, daylight, sunset and actinic. Compared with 98c9ce3f, Max full-scene has 5,460 fewer triangles. Rio Negro was byte-identical. All 1,910 tests, build, typecheck, asset manifests, 27 runtime clips, Backlog doctor, production links, pause/resume, reduced motion and WebGL smoke passed. The exposed feather duster footing needs a separate task.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The WebGPU host has curved, variably inflated tentacles, shaded translucent tips and a moving contact point for the resident clownfish. Max and compact crowns coincide, and the full tank uses 5,460 fewer Max triangles. Root approved after 1,910 tests, typecheck, build, asset checks, both sizes and production controls. Captures and a live-simulation clip are in docs/asset-evidence/rose-host-current/.
<!-- SECTION:FINAL_SUMMARY:END -->
