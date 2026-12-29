---
id: AQ-222
title: Reveal porous limestone and coralline patches on the WebGPU reef
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 22:20'
updated_date: '2026-12-29 22:27'
labels:
  - webgpu
  - reef
  - materials
dependencies: []
references:
  - >-
    https://commons.wikimedia.org/wiki/File:Coralline_algae_encrusted_live_rock.jpg
  - docs/more-realistic-reef-guide.png
documentation:
  - AGENT_TASKS.md
type: enhancement
ordinal: 58000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
At the front of the daylight tank the rock faces and rubble lose the exposed carbonate and irregular coralline margins visible in real reef rock. Restore this material response on the supplied reef geometry.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Exposed slopes show calcareous stone with scale-separated pores, patchy coralline growth and readable crevices under the existing LED fixture.
- [x] #2 Matched Max laptop and phone views and a close shot demonstrate relief, coverage and grounding. Confirm the result in Standard and changing illumination without distracting motion.
- [x] #3 Preserve the supplied assets, WebGL and freshwater appearance. Check the production links and Pause, tests, typecheck and build.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Compare the frozen rock and contact camera with real coralline-encrusted samples and full-tank photographs.
2. Calibrate the WebGPU reef rock material and reflected light while retaining triplanar authoring and lighting controls.
3. Iterate at both target sizes and in close-up, check stability, exercise the production build and verify regression coverage.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root rejected the initial green cast and continuous magenta patches. Following the real rock and Tampa Bay samples the next passes broke the margins with fine pores and warmed the stone. Reduced maximum pit darkening from 75% to 67% after the shadow-floor check caught a crushed blue channel. Final 1440×900 crops at (1172,607) 85×70 and (70,674) 97×62 measure mean HSV saturation 0.170 and 0.266 vs 0.648 and 0.692 before. Phone equivalents 0.165 and 0.262. Max, Standard, sunset, actinic, the rock-sand camera and a later phase reviewed. Production Max passed at both sizes with five links, Pause, Resume and zero console issues. WebGL smoke passed. Final Rio Negro render matched the original exactly. Typecheck, build, manifest and clip checks and 1,826 tests passed. The sand and contact beneath loose rubble remain a separate piece.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Restored carbonate, coralline growth and pore relief in the WebGPU reef rock material. Authored assets, fish, the freshwater habitat and WebGL are unchanged. See docs/asset-evidence/aq222 for the two viewport pairs and the contact camera.
<!-- SECTION:FINAL_SUMMARY:END -->
