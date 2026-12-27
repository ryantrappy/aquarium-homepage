---
id: AQ-188
title: 'Keep coral preview models reusable, correctly framed and measurable'
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 02:53'
updated_date: '2026-12-27 13:27'
labels:
  - modeling
  - rendering
  - reliability
  - responsive
dependencies: []
priority: medium
type: bug
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The coral preview loads its 3.5 MB GLB on each split or turntable switch, never closes the embedded images, and drops delayed results without disposal. At 402 CSS pixels the split grid is 1,102 pixels wide. Its caption uses Blender polygon count as triangle count although the indexed GLB contains 30,720 triangles. The scene also emits a retired shadow setting warning.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep the turntable and current pose across split and turntable views. Release completed, invalid and late-arriving model resources and the shadow target when the studio is closed. Preserve the existing effective shadow mode.
- [x] #2 Show counts and map status from the loaded model, report missing declared textures, and prevent stale or fabricated diagnostics during load or failure. Keep the aquarium usable independently.
- [x] #3 Fit all three preview modes at 402×874 and 1440×900 with the full specimen framed on initial presentation. Verify model requests, decoded image cleanup, the real GLB, controls and the main aquarium in tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reuse the turntable while its canvas is present and share the existing GLB validation and resource disposal paths. Test delayed completion and invalid loads.
2. Replace stale counters with live model diagnostics, bound the starting framing, and adapt the grid and overlay for phone width without altering aquarium lighting or appearance.
3. Repeat the measured view transitions in Chrome, check the asset counts and run build, typecheck and full tests.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Switching from split to turntable and back downloaded the 3.5 MB model three times and never explicitly released nine decoded images. Production Chrome now made one request and closed all three images once on exit, even when decode finished late. Injected normal map failure released the two decoded maps. Reload model restored the full specimen without losing the live tank. The real GLB reported 15,902 vertices, 30,720 triangles and valid map bindings. All 1,519 tests, typecheck, 22 script checks and production build passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 13:27
---
Root review. Checked the initial framing, active zoom and controls, per-image ownership and shadow disposal. No warnings on healthy transitions and no horizontal overflow in any of the three modes at 1440×900 and 402×874. Phone split and turntable originally measured 1,102 and 748 pixels wide. Verified the effective PCF shadow filter and working Pause and Resume while the specimen failed.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Keep the canvas alive across split and turntable, fit the camera to measured vertex radius, correct diagnostics, release obsolete models and allow retry. Fit the preview grid to phone and laptop and keep the live tank unobstructed.
<!-- SECTION:FINAL_SUMMARY:END -->
