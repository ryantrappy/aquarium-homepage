---
id: AQ-203
title: >-
  Optimize Desktop Retina WebGPU Max toward sustained 60 fps via coral LODs,
  batching, and optional dynamic resolution
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:07'
labels:
  - performance
  - webgpu
  - rendering
dependencies: []
documentation:
  - docs/rendering.md
priority: high
type: enhancement
ordinal: 42000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
AQ-182 locked WebGPU Standard and Mobile 402x874 Max at 60 fps (16.7 ms p50), while Desktop 1440x900 2x DPR (2880x1800) Max still renders ~2.57M-2.66M triangles/frame at ~26 ms mean. Targeted background/mid-rock coral LODs, merged instanced batches, and optional dynamic resolution scaling can push Desktop Retina Max to sustained 60 fps without sacrificing hero visual quality.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Reduce Desktop 1440x900 2x DPR WebGPU Max draw calls and triangle count via silhouette-preserving mid/background coral LODs and merged zoanthid/corallite instanced batches while preserving AQ-153 shadows and AQ-162 sticky adaptive quality
- [ ] #2 Evaluate and support a bounded optional/adaptive resolution scale (0.85x-1.0x) on WebGPU Max when sustained frame times exceed 16.7 ms without jarring visual pops
- [ ] #3 Record before/after ?perf=1 frame-time and triangle telemetry showing Desktop Retina Max approaching or sustaining 60 fps on both default 5-fish and stocked 10+ inhabitant configurations
- [ ] #4 Verify visual parity against before captures at 1440x900 and 402x874, keep WebGL fallback unchanged, and pass typecheck, full Vitest, and build
<!-- AC:END -->
