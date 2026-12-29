---
id: AQ-198
title: Add diurnal Actinic Night and feeding-response coral polyp behaviors on WebGPU
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:06'
updated_date: '2026-12-29 00:41'
labels:
  - webgpu
  - corals
  - shaders
  - lighting
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - docs/rendering.md
priority: high
type: feature
ordinal: 37000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Live reef corals noticeably respond to both lighting cycles and food in the water column. Coupling WebGPU coral shaders to AQ-171 Photoperiod and Feed (F) adds biological responsiveness across LPS colonies and zoanthids without altering resting daylight silhouettes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Under Actinic Night photoperiod on WebGPU, subtly boost LPS/zoanthid fluorescence accents, partially close zoanthid skirts, and extend delicate translucent LPS feeding/sweeper cues
- [x] #2 During active Feeding (F), trigger a gentle, temporary coral puff/extension and current-sway response when drifting food passes near LPS colonies
- [x] #3 Preserve Daylight appearance parity, freeze cleanly on Pause/reduced motion, and leave WebGL fallback unchanged
- [x] #4 Verify visually across Daylight, Actinic Night, and Feeding in WebGPU Max at 1440x900 and 402x874, plus unit tests, typecheck, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add pure TS coral-polyp-response.ts controller & reference evaluators for Actinic Night and Feeding responses (zero three/webgpu import in main chunk, Pause freeze, reduced-motion damping, exact 0 Daylight parity). 2. Precompute per-vertex polypClose cupping vectors in zoanthid-crowns.ts for WebGPU zoanthids. 3. Wire WebGPU LPS nocturnal sweeper elongation, Acan rim/oral inflation, zoanthid night closing, and feeding puff/sway/bias in webgpu-motion.ts and nocturnal fluorescence/feeding vitality accents in webgpu-coral-tissue.ts. 4. Connect webgpu-surfaces.ts, webgpu.ts, and aquarium.ts with zero per-frame allocations. 5. Add unit tests, verify typecheck/tests/build, and capture live Before/After WebGPU Max Daylight, Actinic Night, and Feeding screenshots at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified live on Chromium WebGPU Max (1440x900 and 402x874, 2x DPR) across Daylight resting, Plankton Feeding, Actinic Night, Pause freeze, and WebGL fallback with 0 console errors/warnings. Refined Hammer nocturnal fluorescence (+11% base, emerald sweeper tips) and Acan body boost (+14%) after first macro inspection to preserve 3D lobe contrast. Evidence committed under docs/asset-evidence/aq198/. Passing typecheck, 6 Vitest suites (142/142), and production build.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added WebGPU diurnal Actinic Night and Feeding-response coral polyp behaviors (pure TS coral-polyp-response.ts controller, per-vertex zoanthid polypClose cupping, WGSL LPS nocturnal sweepers/Acan feeder rings/feeding puff, and tuned actinic biofluorescence) preserving exact resting Daylight parity, Pause freeze, reduced-motion damping, and WebGL fallback. Verified with 142/142 Vitest tests, typecheck, build, and live Before/After WebGPU Max captures at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
