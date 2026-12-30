---
id: AQ-223
title: Resolve aragonite grains and seat fragments in the WebGPU reef bed
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 22:28'
updated_date: '2026-12-30 00:11'
labels:
  - webgpu
  - reef
  - substrate
dependencies: []
references:
  - 'https://caribsea.com/marine-substrates/'
  - docs/more-realistic-reef-guide.png
documentation:
  - AGENT_TASKS.md
type: enhancement
ordinal: 59000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The foreground currently looks like a smooth grey floor with painted lines, a smooth front band and disconnected specks. Refer to real aragonite samples and the front of a mixed reef for scale, light response and contact underneath the islands.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The WebGPU reef bed and exposed front edge show irregular ivory grains and occasional shell or mineral flecks with reduced repetition. Review the loose fragments against the sand.
- [x] #2 Compare a matched 1440×900 camera and 402×874 phone, Standard and Max and a later wave phase. Verify sand saturation and spatial contrast against the project rubric.
- [x] #3 Preserve fish shadows, Pause, lighting changes, five links, WebGL appearance and the Rio Negro preset. Typecheck, tests and build pass.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Measure the daylight sand and review close and overview references. Inspect the existing texture filtering, scatter and rock contact.
2. Restore substrate texture at grazing angles, ground loose chips and carry the grains around the front lip, confined to the WebGPU reef.
3. Compare motion, lighting and habitat isolation. Verify tests and production controls and include matched captures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reviewed CaribSea Special Grade and Fiji Pink samples and the front of Xiaoxi’s mixed reef. Layer isolation and projected vertices showed that the large fragments already intersect the sand, so contacts follow the supplied geometry. Rejected early visible noise at 58.26 cycles per 1,000 pixels and overbright chips under the arch. In the standard 360,640,720,220 crop the two wave phases show 46.14 and 47.02 cycles with 0.0899 and 0.0886 local RMS. Open foreground at 405,803,605,68 has mean saturation 0.066. Daylight, actinic and sunset reviewed. The fixed Rio Negro frame differed by at most 1/255 in 10 of 5,184,000 pixels. Production Max at both sizes, Standard and phone WebGL held and resumed with five links and no console issues. Reduced motion remained still. Made sand resources lazy after the coral-only lifetime check caught two extra allocations. Typecheck, build, manifests, runtime clips and all 1,828 tests passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Resolved shell-grain relief across the WebGPU reef floor and front edge. Grounded chips using a static, layout-dependent contact texture while retaining the fish shadow pass. No changes to the authored models. Matched frames are in docs/asset-evidence/aq223.
<!-- SECTION:FINAL_SUMMARY:END -->
