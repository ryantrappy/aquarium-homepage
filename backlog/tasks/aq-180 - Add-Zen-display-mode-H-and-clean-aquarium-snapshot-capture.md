---
id: AQ-180
title: Add Zen display mode (H) and clean aquarium snapshot capture
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:17'
labels:
  - ui
  - ux
  - webgpu
dependencies: []
documentation:
  - docs/requirements.md
  - docs/design-principles.md
priority: medium
type: feature
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Users often want to display the photorealistic living reef unobstructed on a monitor or share a clean screenshot without buttons, fish labels, or private telemetry overlays in frame. A toggleable Zen display mode and direct canvas photo capture make the aquarium shine as both an ambient display and a shareable showcase.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Pressing `H` (outside dialogs/inputs) or toggling `Zen mode` in Settings hides HUD buttons, fish name labels, FPS badge, and 2D telemetry overlays for an unobstructed tank view; pressing `H` or `Esc` or tapping a subtle corner reveal control restores the UI.
- [x] #2 Provide a `Capture photo` action that exports a clean PNG or JPEG directly from the live WebGPU or WebGL canvas without DOM chrome or private service labels, downloading with a timestamped filename.
- [x] #3 Maintain full keyboard and screen-reader accessibility (polite status announcements, Escape always restores UI, no trapped focus).
- [x] #4 Cover Zen state transitions, shortcut guards, and snapshot export in tests, and verify at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented Zen display mode (H key / Settings toggle) hiding HUD buttons, fish labels, FPS badge, and 2D telemetry overlays behind inert with a whisper-quiet corner reveal bar (Show controls + quick Capture photo), Escape/H restore, polite screen-reader status announcements, and clean live-canvas PNG export via canvas.toBlob() synced to an immediate render frame. Verified full 2880x1800 lossless non-blank WebGPU PNG export (7.4 MB, 100% non-black/non-transparent), typecheck, full Vitest suite (136/136 files, 1,450/1,450 tests), production build, and live Chrome WebGPU Max at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
