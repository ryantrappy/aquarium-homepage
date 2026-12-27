---
id: AQ-184
title: Keep aquarium controls reachable by touch and keyboard
status: Done
assignee:
  - '@root'
created_date: '2026-12-26 19:43'
updated_date: '2026-12-26 19:48'
labels:
  - accessibility
  - controls
  - mobile
dependencies: []
priority: high
type: bug
ordinal: 25000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A private settings dialog opens on the name field, pushing the title and only close button off the phone screen. Both viewports lose Close when scrolling. Focus stays on the demo fish trigger after opening. Unlinked fish get tab stops but no keyboard action.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Open Settings at its title with a reachable Close control throughout scrolling. Explicit edits must still move focus to the name field and closing must restore focus to the opener.
- [x] #2 Give the demo fish panel predictable initial focus and dismiss it on focus exit, outside tap and Escape without activating aquarium shortcuts in the panel.
- [x] #3 Allow Enter and Space to inspect visible display-only fish without navigating or interfering with native linked fish, context menus or occlusion rules.
- [x] #4 Cover the regressions in tests and Chrome at both project sizes in private and demo modes.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reproduce keyboard behavior in isolated private and demo fixtures at 1440×900 and 402×874.
2. Correct initial focus and scrolling in Settings, the demo panel focus lifecycle and display-only fish activation.
3. Verify explicit edits, focus restoration and the native service link path, then run the full suite.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the name field stealing focus on both viewports and scrolling private Settings by 285 px on the portrait phone. Both Enter and Space produced zero inspection cards on display-only fish. In the demo, opening the stocking panel left focus on its trigger and tabbing away left it open. Four regression cases failed before the fix. Now all 78 focused tests and 1,477 total tests in 135 files pass, as do typecheck and production build.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-26 19:48
---
Root review. Verified private and demo production WebGPU Standard sessions in Chrome at 1440×900 and 402×874 with a temporary ten-fish configuration. Initial scroll was zero, Close stayed visible at 1190 and 1358 px scroll, Edit focused the visible name field, and Escape or a touch on Close returned focus to the opener. Each inspection key opened one card and made no navigation. A native link still opened its own intercepted tab. The demo slider changed from five to six, Escape preserved inspection and restored focus, and outside pointer and focus exit dismissed the panel.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Fixed Settings focus and its sticky close control. Gave unlinked fish button semantics and keyboard inspection while leaving native service navigation intact. Prevented global aquarium shortcuts from handling a demo control interaction.
<!-- SECTION:FINAL_SUMMARY:END -->
