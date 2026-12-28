---
id: AQ-206
title: >-
  Add photoperiod-aware 3D hardware lighting and click-to-inspect telemetry
  popovers
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-27 15:08'
updated_date: '2026-12-28 23:43'
labels:
  - webgpu
  - telemetry
  - ui
  - lighting
dependencies: []
documentation:
  - docs/requirements.md
  - docs/rendering.md
priority: medium
type: enhancement
ordinal: 45000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The 3D titanium heater (AQ-176), 3D acrylic ATO sight gauge (AQ-177), and rear powerhead (AQ-172) look cohesive in Daylight, but can be further refined across Sunset and Actinic Night lighting and made interactively inspectable on click/tap without cluttering the tank HUD.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Adapt 3D heater, ATO gauge, and powerhead OLED display luminance/contrast cleanly across Daylight, Sunset, and Actinic Night photoperiods, including a subtle warm amber heater-coil glow at night when CPU temperature rises
- [x] #2 Allow clicking or tapping any visible 3D hardware piece to open a compact aquarium-styled read-only inspection popover displaying exact configured sensor/disk/interface details and a direct Settings shortcut (never inventing live readings or adding service health monitoring)
- [x] #3 Keep keyboard accessibility, Escape dismissal, Pause/Zen compatibility, and WebGL fallback intact
- [x] #4 Add unit tests and verify across Daylight and Actinic Night at 1440x900 and 402x874 on WebGPU Max
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Blend hardware display output and a fresh-temperature coil accent from the applied WebGPU photoperiod. Keep the existing WebGL path.
2. Reuse the existing 3D hardware hit routing to open a keyboard-accessible read-only popover. Build it from the active, private configured source and authentic measurement. Link directly to that equipment setting and dismiss on Escape, access loss, unavailable render or Zen.
3. Add focused tests for lighting, telemetry/source matching, and the inspection interaction. Hand off both viewport visual checks to Root.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented WebGPU photoperiod-dependent OLED and gauge luminance and an amber coil accent driven by fresh matching CPU samples. Hardware inspection reuses the existing scene ray, leaves service links and feeding independent, and opens a compact read-only readout with the exact selected source and reported measurements. The keyboard inspection test exercises Pause, Escape and focus restoration. The scene tests verify inspection disappears in Zen, on private access loss and on fallback to WebGL. All 69 targeted tests passed with one worker. Typecheck and git diff --check passed. Native WebGPU Max review at 1440×900 and 402×874, including click targets and Daylight/Actinic appearance, remains with Root.

Production WebGPU Max fixture review passed at 1440×900 and 402×874 in Daylight, Sunset and Actinic Night. Screens retained legible digits. Sampled desktop highlight-luma means (0–255, brightest eighth of each display region) were heater 147/137/116, pump 191/183/164, and gauge 188/180/165 across those modes. With the same camera and actinic exposure, the coil turned from amber RGB 189/148/148 at a fresh 82.375 °C to cool RGB 26/86/136 when the sample became stale. Physical clicks and touch on all three items, exact fixture data, Settings focus, Escape, Pause, Zen, signed-out privacy and WebGL fallback passed. The first phone reservoir popover covered its gauge, so its anchor now uses the projected top of the gauge. That layout correction requires native recheck on the rebuilt production server.

After the reservoir placement correction, reran the WebGPU Max production fixture at 1440×900 and 402×874. The panel stayed 10 CSS pixels clear of the gauge at both sizes. Screenshots confirm the on-model percentage, exact source and readout, close control and Equipment settings button are simultaneously visible. All three physical click/tap targets, keyboard opening, Escape with focus restoration, the three direct Settings shortcuts, Pause, Zen, and stale heater readings passed again in the same run. No browser warnings, errors or failed responses. Script and captures are in /private/tmp/aquarium-audit-1226 under picker206.cjs and picker206-{desktop,phone}-reservoir.png. The 10 component checks and typecheck also passed after the correction.

Integrated the corrected reservoir layout with merged main 0908f95. Root reran the production browser checks at both project sizes, including daylight, sunset and actinic, stale readings, physical clicks and taps, keyboard operation, focus return, all three Settings shortcuts, Pause and Zen. The demo requested only /api/auth/session. The forced WebGL control passed. No warnings or failed requests in the corrected private checks. Typecheck, 22 script checks, production build and all 1,764 tests passed.

Root captured the same paused scene with synthetic readings on main 0908f95 and the AQ-206 production build. The desktop pump click and phone reservoir tap opened no panel before and the source panel after. Both runs completed without browser or request errors. The PR now pairs the views side by side.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @Sol
created: 2026-12-28 05:53
---
The branch is ready to integrate with main. Use a private WebGPU Max fixture with a fresh warm CPU sample, disk and interface data. Inspect all three items and exercise their direct Settings shortcuts. Recheck the night coil with a stale sample, and verify the demo never exposes inspection data.
---

author: @root
created: 2026-12-28 13:29
---
Root review for @Sol. The phone reservoir capture obscures the gauge. Place the popover beside or above it so the displayed percentage, buttons and source values can all be seen at 402×874. Retain focus restoration and verify the result on both project sizes after the rebuild.
---

author: @Sol
created: 2026-12-28 18:44
---
Resolved the phone reservoir overlap. The popover now anchors above the projected gauge, leaving a measured 10 CSS pixel gap on both project sizes. Both corrected production runs passed all requested interaction checks and show the gauge, percentage, source values and controls together.
---

author: @root
created: 2026-12-28 18:47
---
Root review. The corrected reservoir panel leaves a measured 10 CSS pixel gap from the visible hardware on both screens. The panel, source and buttons stay on screen. The pump, heater and reservoir report only the provided telemetry and display the origin and timestamp. Test images in docs/asset-evidence/aq206/ use labeled local fixtures.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Made WebGPU equipment inspectable by pointer and keyboard, added shortcuts to its settings and adapted the three displays to the current lighting. Included temperature-dependent heater glow and privacy, motion and stale-data checks.
<!-- SECTION:FINAL_SUMMARY:END -->
