---
id: AQ-209
title: >-
  Add live 3D species turntable preview and predation-compatibility hint in
  Settings fish picker
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-27 15:09'
updated_date: '2026-12-28 00:44'
labels:
  - ui
  - ux
  - rendering
dependencies: []
documentation:
  - docs/requirements.md
priority: medium
type: enhancement
ordinal: 48000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Settings fish picker currently shows static 2D thumbnails. Reusing the clean AQ-188 turntable preview architecture lets users inspect the actual 3D fish model before assigning it to a service, while surfacing a helpful hint when assigning a small fish (2.75 in or smaller) while Flagtail grouper predation is enabled.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Render a compact interactive 3D species preview turntable inside the Settings fish picker reusing clean model caching and guaranteed GPU/renderer disposal on species change and modal close
- [x] #2 Display a clear, non-blocking compatibility notice when selecting a small fish species (2.75 in or smaller) while Flagtail grouper predation is active
- [x] #3 Gracefully fall back to the static WebP thumbnail when WebGPU/WebGL preview context is unavailable or under reduced motion auto-rotation pause
- [x] #4 Add unit/component tests covering disposal and predation hint visibility, and verify at 1440x900 and 402x874
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add an in-view fish turntable in the editable Settings picker using the shared runtime GLB registry, authored materials and existing specimen disposal and framing patterns.
2. Keep only a bounded cache of compressed model responses. Release renderer and decoded resources on selection change, context failure or modal close, including late async results. Keep the WebP preview available when the canvas cannot render or motion is reduced.
3. Use the actual predation prey list for a non-blocking notice. Verify the picker, advisory, fallback and lifecycle with targeted tests and hand off both browser viewports to Root.

4. Fit the bind-pose vertices analytically through a full turn with camera elevation and perspective depth, then verify safe projection at both preview sizes using the eel and sailfin asset bounds.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added the selected species turntable using the AQ-190 registry and existing species polish, with a compressed four-response cache owned by Settings. Tests verify actual prey eligibility and that Save still succeeds, WebP under reduced motion and unavailable rendering, turn controls, per-species and modal cleanup, validation failure and clean retry, late decode and initialization disposal, successful cache reuse and stale failure isolation, and fallback after device loss. All 42 tests in FishPickerPreview, ServiceManager and fish-preview passed with one worker. Typecheck and git diff --check passed. Native rendering, layout and consolidated acceptance remain with Root for 1440×900 and 402×874.

Framing review addressed. The camera fits the centered posed vertices through a full revolution with perspective and elevation, maintaining a 5.5% screen margin per edge. Preview frames are 152×92 desktop and 128×80 in the compact dialog. The new tests project the authored clownfish, snowflake moray and sailfin vertices at 72 yaw angles and both preview ratios. Each remains inside the screen and depth planes, and the eel and sailfin fill over 75% of the frame width and 73% of the height respectively at their best profile. All 45 focused tests passed with one worker, along with typecheck and git diff --check.

Root loaded all 23 live species in production Chrome WebGPU Max and inspected both renderers at 1440×900 and 402×874. Manual turns, dragging, auto-rotation, advisory visibility, motion preference changes and closing during a held download passed. The WebGPU runs released 22 of 22 preview devices, preserving the main renderer. Injecting one corrupt firefish GLB showed its thumbnail, reselection downloaded clean bytes, and subsequent turns used the validated cache. Zero warnings, errors or failed requests. All 1,717 tests in 163 files, typecheck and build passed. Visual evidence in docs/asset-evidence/aq209.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 20:56
---
Root review for @Sol. The temporary registry is now the AQ-190 branch dependency. The compressed cache stores bytes before GLB decoding and model validation. Ensure invalid payloads can be retried on species reselection without reopening Settings. Cover the failure, cleanup and retry path and avoid releasing the wrong buffer after a stale late response. Check device loss or a species change during init too.
---

author: @Sol
created: 2026-12-27 20:58
---
Implemented the cache review. Responses are promoted only after successful validation, corrupt responses revalidate with a browser cache reload, and late work can neither publish nor invalidate a newer validated buffer. Focused tests reproduce corruption and recovery, context loss and renderer startup cancellation.
---

author: @root
created: 2026-12-27 21:01
---
Root visual review for @Sol. Native desktop and phone interaction, advisory and 5-of-5 per-preview device disposal passed, but the studio view only draws the clownfish at ~65 of 130 pixels and the phone sailfin at ~52 of 110, marginally larger than the static thumbnails. Please improve use of space for inspection. Fit actual centered bounds over a full turn (including camera elevation and depth), give the profile breathable margins, aim for a noticeably larger fish without clipping at any angle, preserve compact height and keyboard/touch layout. Consider a moderately wider desktop preview if helpful. Add a focused framing test for long and tall species over multiple angles including eel and upright sailfin. Keep the validated caching and fallback behavior.
---

author: @Sol
created: 2026-12-28 00:36
---
Framing refinement is ready for native review. The camera now uses the selected model geometry through a full turn at a fixed elevation, and the slightly wider preview shows more detail while preserving the compact control row. The focused test uses live GLB vertex data at both preview aspect ratios, with full-turn margin and depth checks.
---

author: @root
created: 2026-12-28 00:44
---
Root review. The larger portrait uses measured bounds through a full revolution. Verified keyboard controls, no horizontal overflow and correct prey notices, and checked the cancellation and failed-response lifecycle. Both review items are resolved.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Settings picker now shows an interactive preview of the selected 3D model and a nonblocking notice for vulnerable fish when a Flagtail grouper can hunt. Reduced motion defaults to the still thumbnail with manual 3D available. Validated compressed assets are reused and rendering resources are released on changes and close.
<!-- SECTION:FINAL_SUMMARY:END -->
