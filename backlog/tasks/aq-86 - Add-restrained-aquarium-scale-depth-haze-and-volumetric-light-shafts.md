---
id: AQ-86
title: Add restrained aquarium-scale depth haze and volumetric light shafts
status: In Progress
assignee:
  - '@root'
created_date: '2026-11-08'
updated_date: '2026-11-29 04:22'
labels:
  - optics
  - photorealism
  - rendering
dependencies:
  - AQ-39
  - AQ-14.6
  - AQ-70.6
references:
  - src/rendering/scene/underwater-optics.ts
  - src/rendering/scene/aquarium.ts
  - AQ-39
  - AQ-14.6
  - AQ-70.6
  - docs/asset-evidence/aq86/compositing-20261112/review.json
documentation:
  - docs/rendering.md
priority: '2'
type: feature
ordinal: 93000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Give the tank visible depth with a restrained haze that starts behind the primary fish swimming volume and soft volumetric light shafts descending from the surface, without open-ocean fog, a blue veil, or a dark vignette. The graded background and the background/sand seam are covered by AQ-39, AQ-14.6, and AQ-70.6; this task adds only the missing fog/vignette-adjacent depth cues, constrained by the standing forbids: AQ-39 §1.1 rejects open-ocean fog, AQ-14.6 AC #3 forbids an open-ocean vignette, and AQ-14.2 AC #4 forbids blur/vignette/dark overlay. Unless Ryan/Root explicitly amend AQ-39, AQ-14.6 AC #3, and AQ-14.2 AC #4, no open-ocean fog, blue veil, blur, or dark vignette may be added under this task. (Video-review finding, 2026-11-08: the tank reads flat, with no depth haze and a hard horizontal background/sand seam.)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Haze is visible in the rear water column / graded background, starts behind the primary fish volume (z < -1.5), and leaves foreground and mid-tank fish colours un-veiled at 1440x900 and 402x874
- [ ] #2 Soft volumetric shafts descend from the surface, weaken with depth, freeze under pause / reduced motion / page-hidden, and never flicker
- [x] #3 No open-ocean fog, blue veil, blur, or dark vignette is added; any vignette decision is recorded with amended ACs in AQ-39, AQ-14.6, and AQ-14.2 first
- [x] #4 The hard horizontal background/sand seam is gone at 1440x900 and 402x874, verified in look-dev captures
- [ ] #5 No frame-time regression at either viewport; Root reviews the captures before Done
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Root agent reviews the completed work before the task is marked Done.
- [ ] #2 Implementation follows project policy: default to Luna with high reasoning effort for routine work; root may choose a stronger model for demanding tasks.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Root renderer correction: verify the existing shaft offscreen/additive blend path against Three WebGLState, remove repeated alpha attenuation so soft shaft radiance survives compositing, and preserve exact motion/depth/tier contracts. Cover the actual pass materials/render-state restoration, then compare native fixed-pose scenes at both target viewports before tuning intensity. Keep haze/seam and measured-budget acceptance open until separately demonstrated.

Root rear-seam iteration: compare settled native two-size views, then replace generic lateral sand darkening with bounded rear-wall contact illumination falloff. Preserve warm foreground, sharp grain geometry, water clarity and current substrate work. Verify actual shader compilation/captures before acceptance; no blur, full-frame vignette, model or navigation changes.

Compare the fixed laptop pose before and after lengthening the raymarched surface-light falloff. Keep the existing depth clip, scattering budget and clear foreground. Accept the trial only if the upper water gains readable shaft detail and the lower water stays neutral.

Clip the raymarch to the exact glass-enclosed water volume before midpoint sampling. Compare the upper-water shaft profile against the fixed current laptop baseline and retain the existing lower-water falloff and quality-tier budgets.

Drive the water surface, fallback shafts, raymarched shafts and both caustic channels from the existing suspended scene clock. Verify that pause, reduced motion and page visibility hold a nonzero phase and resume without a time jump.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root renderer correction2026-11-12: Three WebGLState confirms normal offscreen blending and straight-alpha additive compositing were multiplying already-weighted shaft radiance by alpha again. Store shaft radiance with NoBlending, composite premultiplied ONE/ONE, and use the same premultiplied convention for the fallback plane. Raymarch now starts behind front glass z2.8 and stops at depth/rear glass z-5.5, skipping samples above the actual surface or below substrate rather than lighting the air before the tank. Restored shared surfaceY3.75 for rendered surface/shaft/caustic projection (visible surface had drifted from the old2.66 projection constant). Added pass-level material/state regressions covering depth and both shaft-draw exceptions.66 focused tests and typecheck14script checks pass. Native final-pose art/seam/budget gates remain open; no Done claim.

Root native review of35581ed at both exactDPR1 sizes saved under docs/asset-evidence/aq86/compositing-20261112/. All current assets ready, no captured shader warnings/errors. Soft overhead light now survives blending, foreground objects stay sharp; hard rear-sand seam remains visibly unresolved, and full reference-level shaft shape/freeze/budget acceptance is not claimed. Keep task open.

Root native trial softens the bright floor/rear-wall cut with substrate-only contact illumination over the final0.95display units, retaining sharp warm foreground grains. Removed the old arbitrary lateral sand vignette. No geometry, fish/navigation, full-frame overlay or blur changes.18sand/caustic tests pass; exact-source final captures and shader-log review follow. This is a functional/art iteration handoff, not full shaft/freeze/performance acceptance.

Root final exact-source219e3da two-size review: native before/after PNGs and ready renderFrozen sidecars under docs/asset-evidence/aq86/rear-seam-20261112/. Harsh bright horizontal cut is now a soft rear-floor contact transition at both1440x900/402x874; Root acceptsAC4. Physical floor/wall boundary remains geometrically present. Laptop clear-channel20x30region max adjacent-row display-luminance jump falls108.25 to28.66 (~73.5percent); no whole-frame/phone numeric claim. After reload zero captured consolewarnings/errors; mapless front-edge shader repairedAQ70.12. Isolated43focused tests/4files, typecheck14scripts, productionbuild pass. Before shadererrors and frozen inspection timings invalidate runtime cost comparison; AC5 and fullshaft/haze/freezegates remain open. No model/Blender edits.

2026-11-15 active-only verification: existing shaft materials/offscreen pass already implement premultiplied ONE/ONE additive compositing and restore renderer state; light-shafts.test.ts plus underwater-optics.test.ts pass 28/28, and the recently run aquarium-lifecycle suite passes 46/46 including full-height haze/shaft planes. AC4 rear-seam softening remains checked with saved 1440x900/402x874 evidence. Existing AQ86 capture sets are source-pinned to older commits (35581ed and 219e3da), so they are not current-source visual acceptance; no browser/GPU frame-time measurement was available. Keep AC1/2/3/5 and Root DoD open; no code or scene values changed.

Root laptop review 2026-11-20. Extended the high-tier raymarched shaft falloff from the shared surface height and maintained a smooth floor cutoff. Midpoint samples eliminated the visible diagonal dither pattern exposed by the brighter trial. The ray bounds, occluder pre-pass, sample count and render-target size remain unchanged. Compared with docs/asset-evidence/aq87/anchor-depth-review/laptop.png at the same scene pose, the upper clear-water rectangle (520,115)-(815,290) gains mean RGB 2.85/4.01/6.28 encoded values, with blue peak change 17. The inspected lower arch and foreground sand rectangles are pixel-identical. Two adjacent 1/60 s phase comparisons in the upper rectangle have blue mean differences 0.414 and 0.419, with maxima 3. Current 1440×900 DPR 1 capture docs/asset-evidence/aq86/surface-shaft-depth-review/laptop.png shows 12 inhabitants with no failed assets or browser warnings or errors. Both captures include concurrent sand and glass styling. Checked AC3 for the depth-occluded shaft adjustment and clear foreground. Keep the full temporal/visibility, haze and frame-time criteria open.

Root verified the glass-bounded high-tier shaft interval before sampling. It uses the actual wide/narrow enclosure and opaque scene depth. The final upper focus increases average blue by 7.58 display levels in a matched 1440×900 clear-water rectangle, with unchanged sampled lower arch and sand. Two adjacent 1/60 s comparisons in that rectangle have mean absolute blue difference below 0.77 and a maximum of 4. Browser loaded all assets with no warnings/errors. The fallback Gaussian now multiplies signed distance by itself. Evidence in docs/asset-evidence/aq86/bounded-shafts-20261128. Wider temporal, stop-state, haze and frame-time criteria remain open.

Root verified the shared optical phase for the current scene. Both shaft paths, the water surface, the caustic texture and key/fill lighting now read the already-suspended scene clock. A lifecycle test verifies nonzero phase retention and gap-free resume through pause, reduced motion and page hide. Native laptop pause and reduced-motion pairs each match in sampled upper water and lit sand. Full frames differ in fish and reflections and are recorded as scoped lighting evidence. See docs/asset-evidence/aq86/bounded-shafts-20261128. Wider temporal, haze and timing criteria remain open.
<!-- SECTION:NOTES:END -->
