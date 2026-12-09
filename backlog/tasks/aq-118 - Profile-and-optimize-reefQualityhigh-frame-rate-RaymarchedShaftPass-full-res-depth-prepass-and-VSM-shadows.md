---
id: AQ-118
title: >-
  Profile and optimize ?reefQuality=high frame rate (RaymarchedShaftPass,
  full-res depth prepass, and VSM shadows)
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-09 04:43'
labels:
  - neon_investigations
dependencies: []
priority: medium
type: enhancement
ordinal: 154000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In live headless Chromium verification, default quality runs at 38-40 FPS (1440x900) and 60 FPS (402x874), while `?reefQuality=high` drops to 4-6 FPS (~160-288 ms/frame) under software rendering due to combining the full-resolution depth prepass, 16-step `RaymarchedShaftPass`, `2048x2048` VSM shadow map, 71,968-tri 4K live rock, 19 coral colonies, and 20+ skinned/flex-shader fish.

### Investigation & Fix Plan
1. Profile per-pass frame cost (depth prepass, raymarched shafts, VSM shadow pass, rock/coral main pass, fish flex pass) on real GPU hardware and headless Chromium.
2. Evaluate edge-aware bilateral upsampling for half-res shafts (eliminating fish edge halos without needing a full-resolution depth pass + full-res 2x2 min-depth tap), static-reef shadow caching vs dynamic-fish-only shadow updates, and `adaptive-quality` step-down tuning.
3. Document measured before/after frame times and keep all light-shaft/optics tests passing.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Measured per-pass frame-time breakdown documented for default vs ?reefQuality=high at 1440x900
- [ ] #2 High-tier optimizations measurably reduce frame time without reintroducing fish border halos, shadow bleed, or water-surface washout
- [ ] #3 light-shafts.test.ts, underwater-optics.test.ts, and aquarium-lifecycle.test.ts pass
<!-- AC:END -->
