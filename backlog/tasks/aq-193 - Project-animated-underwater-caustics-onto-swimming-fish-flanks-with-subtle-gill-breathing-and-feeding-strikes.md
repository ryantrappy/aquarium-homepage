---
id: AQ-193
title: >-
  Project animated underwater caustics onto swimming fish flanks with subtle
  gill breathing and feeding strikes
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-27 15:04'
updated_date: '2026-12-28 13:21'
labels:
  - webgpu
  - shaders
  - fish
  - photorealism
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: enhancement
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Real reef aquarium photographs show delicate moving water-surface caustic ripples dancing across upper fish flanks as fish pass beneath LED shafts, alongside gentle operculum breathing and mouth strikes when eating. Adding these micro-realism cues on WebGPU elevates close-up and Follow-Cam realism significantly.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Project subtle depth-attenuated, photoperiod-aware animated caustic ripples onto upper fish flanks on WebGPU without washing out species markings or affecting WebGL fallback
- [x] #2 Add subtle continuous operculum/gill breathing modulation and brief mouth-opening strike cues when fish intercept food pellets, freezing cleanly during Pause and reduced motion
- [x] #3 Verify visually in live WebGPU Max (overview and Follow-Cam close-up) at 1440x900 and 402x874 against real reef photography with zero console errors
- [x] #4 Add unit coverage and pass npm run typecheck, Vitest, and npm run build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reuse the reef wave field for WebGPU fish flank highlights. Bound the linear-light response and gate it with depth, overhead visibility and the photoperiod. Hold the fish caustic phase during Pause and reduced motion.
2. Layer subtle independent gill breathing and the existing pellet interception pulse on authored jaw and gill pivots. Use bounded local deformation on simpler rigs and preserve the authored predation strike.
3. Verify packed rigs, fallback deformation, freeze, lighting bounds and native material wiring with focused tests and typecheck. Hand off the full build and two-viewport visual review to Root.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Sol implementation handoff. Fish reuse the native wave field with two texture reads. Highlight gain stays between 0.975 and 1.24 in linear light before the existing fixture color, falls with beam footprint and depth, and scales to 0.41 in Actinic Night. Separate eyes and fins keep their existing PBR response. In the running aquarium fixture, Pause and reduced motion hold the fish wave phase, gill pose and jaw pose exactly. The phase resumes on the simulation clock.
The pellet controller test verifies the strike pulse starts on the exact intercept step and ends during the 0.24 s coast. Packed clownfish, sailfin, blue tang and grouper tests confirm that a strike lowers skinned lip vertices and the gills continue swinging gently at rest. The watchman goby test verifies the bounded deformation fallback and unchanged WebGL response. The authored grouper predation tests still pass.
Verification passed: 46 tests across seven scoped files, the separate aquarium lifecycle case, npm run typecheck (22 script checks), and git diff --check. Root still needs the full Vitest and production build, live WebGPU Max overview and Follow-Cam at 1440×900 and 402×874, and a WebGL visual regression check. Suggested reference photos are entries 1, 39 and 40 in docs/photorealism-reference.md. Review a light-facing flank during daylight and actinic feeding against the referenced pigment edge, dorsal bars and shallow-water caustic structure.

Root integrated the shared AQ-199 water clock and AQ-190 registry on main 3b824a3. The regenerated 17-swimmer report includes separate authored-face padding. Verified passage and approach capsules. All 1,738 tests across 166 files passed with Vite 8.4.6, plus typecheck, 22 script checks, production build, 23 runtime clip checks and 32 asset manifest files. All 147 shipped GLBs passed the study-file audit.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-28 00:38
---
Root full-suite review for @Sol. One regression test at src/rendering/scene/webgpu-perf.test.ts still matches the old applyWebGPUCaustics argument list literally. Update the test to continue verifying that the same visibilitySample is passed only once and the new flank argument is supplied. Also check that the authored jaw gain stays within the expanded flex bound (or bound it and document the extra margin for this overlay). Please exercise all real rigs in the focused regression as appropriate. No edits to the separate AQ-199 water work.
---

author: @Sol
created: 2026-12-28 00:42
---
Addressed the full-suite review. The performance regression asserts one visibility-grid lookup and verifies that its existing sample and the flank mask reach the caustic pass. The packed-mesh regression now covers all 11 authored swimmers, including the native tang geometry preparation. It caught the Banggai ventilation cycle rotating toward closure, so pellet strikes now use the authored hinge axis with the opening sign determined in body coordinates. All 11 skinned lower lips move down on the strike. A continuous clip-to-overlay bound using joint excursions, bind-space vertex radii and skin weights reached 2.23% of body length on the grouper. The runtime envelope reserves a separate 2.5% authored-face margin alongside the shader-only flex bound. All 22 scoped tests passed across performance, face rigs, runtime envelope and grouper. Typecheck and git diff --check passed.
---

author: @root
created: 2026-12-28 13:21
---
Root review. Verified the fixed Banggai hinge direction and shared visibility sample. Eight production Chrome sessions each resolved 16 live links and 41 GLBs, with zero console warnings, errors or failed resources at 1440×900 and 402×874. Reviewed daylight, sunset, actinic, overview, Follow-Cam, menu launch, feeding, Pause and reduced motion against the reference catalog entries 1, 39 and 40. Darker clownfish orange, bright bars and the sailfin stripe pattern remain distinct. Both WebGL controls passed. Evidence is in docs/asset-evidence/aq193/.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added depth-aware wave light to WebGPU upper fish flanks, independent gill breathing and timed mouth movement at feeding strikes. Retained the navigation envelope, Pause and reduced motion. Verified the production experience at both sizes and the fallback.
<!-- SECTION:FINAL_SUMMARY:END -->
