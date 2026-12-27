---
id: AQ-209
title: >-
  Add live 3D species turntable preview and predation-compatibility hint in
  Settings fish picker
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:09'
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
- [ ] #1 Render a compact interactive 3D species preview turntable inside the Settings fish picker reusing clean model caching and guaranteed GPU/renderer disposal on species change and modal close
- [ ] #2 Display a clear, non-blocking compatibility notice when selecting a small fish species (2.75 in or smaller) while Flagtail grouper predation is active
- [ ] #3 Gracefully fall back to the static WebP thumbnail when WebGPU/WebGL preview context is unavailable or under reduced motion auto-rotation pause
- [ ] #4 Add unit/component tests covering disposal and predation hint visibility, and verify at 1440x900 and 402x874
<!-- AC:END -->
