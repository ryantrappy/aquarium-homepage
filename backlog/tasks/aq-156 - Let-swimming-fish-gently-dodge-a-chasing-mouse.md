---
id: AQ-156
title: Let swimming fish gently dodge a chasing mouse
status: Done
assignee:
  - '@root'
created_date: '2026-12-22 14:57'
updated_date: '2026-12-22 15:12'
labels:
  - interaction
  - motion
dependencies: []
documentation:
  - AGENT_TASKS.md
type: enhancement
ordinal: 210000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Fish should visibly notice a mouse approaching through the water while remaining practical service links. A full click startle before activation would make them harder to catch.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A nearby moving mouse prompts a short, visible swim away that eases back to ordinary swimming. Distant and parked pointers do not keep fish fleeing.
- [x] #2 Aiming, clicking a fish or its label, and keyboard activation remain reliable. Touch and camera gestures do not trigger avoidance.
- [x] #3 Preserve normal motion constraints, pause, reduced motion and the WebGL fallback. Verify steering and clickability in tests and a local WebGPU laptop review.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Compare recent mouse motion with the projected fish in the WebGPU scene, ignoring gestures and leaving a safe aiming area. 2. Apply a brief, bounded change to direction and pace through existing swimming and collision checks. Keep focus, feeding, predation and click reactions in control. 3. Test direction, recovery, input gating and link activation, then review Max WebGPU locally at 1440 × 900 and run the full checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root review of the first local Max WebGPU pair at 1440 × 900 and 2× showed the blue tang 8.65 CSS px lower after 0.6 s and 12.46 px lower at 1.0 s when approached from above. A native click during pursuit opened the blue tang service and inspection card. Clicking the yellow tang caption selected its own service. The lifecycle fixture initially put the test fish behind the reef. Staging it in front with an explicit visibility check verified the mouse interaction in WebGPU and the unchanged WebGL behavior.

Final production WebGPU run on Chrome Metal at 1440 × 900 and 2× reproduced the same baseline and dodge deltas. In controlled 30 Hz frames the vertical offset fell from 12.46 px at 1 s to 7.29 px at 1.5 s. Body click opened a native popup and inspected Internet Archive, the label selected Google, Enter selected Wikipedia, Pause held position and resume restarted movement. Outbound requests were blocked in the test profile. Typecheck including 22 scripts and the production build passed.

Root reviewed steering, interaction and the final diff. Eight new tests cover approach geometry, release, steering and pace, obstruction, labels, pause, reduced motion, touch, dragging and renderer gating. The concurrent default run reported 14 timeouts only. The complete npm test -- --maxWorkers=2 rerun passed all 1,374 tests in 126 files with the existing test timeouts. No service configuration, model or deployment changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
WebGPU fish briefly adjust direction and speed when a moving mouse approaches. Aiming releases the dodge and parked pointers cannot sustain it. Verified with matched Max Chrome runs, live native link and Pause checks, the full 1,374-test suite, typecheck and production build.
<!-- SECTION:FINAL_SUMMARY:END -->
