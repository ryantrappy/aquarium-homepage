---
id: AQ-194
title: >-
  Add species display behaviors for flasher wrasse fin flaring, tang dorsal
  displays, and grouper camouflage
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:04'
updated_date: '2026-12-31 13:24'
labels:
  - fish
  - behavior
  - webgpu
  - animation
dependencies: []
documentation:
  - docs/fish-behavior-design.md
  - docs/reef-fish-roster.md
priority: medium
type: feature
ordinal: 33000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reef fish communicate through posture and fin extension: McCosker's flasher wrasse flares its dorsal and anal fins during sunset cruising, tangs briefly raise dorsal spines when passing closely, and Flagtail groupers darken slightly against shadowed live rock. Adding subtle event-driven displays deepens naturalistic behavior.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Trigger brief dorsal/anal fin-flare displays on McCosker's flasher wrasse during Sunset photoperiod or open-water darts and on tangs during close proximity passes
- [x] #2 Add subtle perch-proximity coloration modulation for the Flagtail grouper when resting near shadowed rock ledges on WebGPU
- [x] #3 Freeze display animations cleanly during Pause and respect reduced motion while keeping collision bounds and click targets accurate
- [x] #4 Add deterministic unit tests and verify live in WebGPU Max at 1440x900 and 402x874
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Review the earlier display prototype and its ledge reachability finding against the current reef and the four live fish rigs. Isolate moving fins using measured anatomy, keep collision envelopes and projected links accurate, and verify a naturally reached shaded rest. Check WebGPU Max at 1440×900 and 402×874, controls and compatibility. Review the change in its own PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root verified the full demo on native Chrome WebGPU Max. A read-only browser probe logged display values and clicked Pause at the event. It did not set any position, route, speed, or behavior. The wrasse and sailfin displayed and held. The grouper entered idle at the central arch with pigment blend 0.452 at tick 2,495 on desktop and 1,832 on phone. Both runs loaded 53 GLB responses with no warnings or errors. The matched portraits and 40-frame cycle in docs/asset-evidence/aq194 are isolated views for inspection. Tests load the actual Standard and Max rigs and reef geometry, confirm two clear approaches with unforced navigation, correct fin parts, folded and extended ray hits, label error below 1 CSS pixel, and a bounded collision radius at 16 clip phases. 1,908 tests in 199 files passed, as did typecheck, 22 scripts, 32 manifest files, 27 clips, build, git diff --check and Backlog doctor. Live checks on WebGPU and WebGL confirmed both sizes, all five links, keyboard activation on desktop, Pause and resume, reduced motion, Settings and Services.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-31 04:57
---
Root is taking over the unfinished integration after the earlier review of staged grouper poses. Confirm that actual movement reaches a shaded ledge on today's reef, and check for unintended distortion of the trunk, eye, tail or fin roots. Preserve the supplied models, freshwater and fallback.
---

author: @root
created: 2026-12-31 05:06
---
Full-stock Max review on the current reef reproduced the rare shade problem. The grouper picked the right ledge, then broke off to feed before settling. A grid check of the actual collision geometry found an additional covered corridor at the central arch with nine direct approaches from open water. Add that alternative after the same depth, clearance, frustum and light checks. Verify via normal movement.
---

author: @root
created: 2026-12-31 13:23
---
Root review complete. The additional arch berth and local selection solved the natural approach issue without forcing a behavior. Separate connected surfaces keep the hull, tail and pelvic fins fixed. The authored models, WebGL presentation and Rio Negro mapping remain intact.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
McCosker’s wrasse and three tangs now fold their actual fins during cruising and raise them for displays. The grouper darkens only while resting near verified cover. WebGPU Max runs at 1440×900 and 402×874 confirmed all three event types during ordinary movement. No model files changed.
<!-- SECTION:FINAL_SUMMARY:END -->
