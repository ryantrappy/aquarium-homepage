---
id: AQ-159
title: Rotate mobile portrait viewports 90 degrees into scaled landscape tank mode
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-23 20:50'
updated_date: '2026-12-23 21:01'
labels:
  - frontend
  - responsive
  - ui
dependencies: []
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Portrait mobile screens (such as the 402x874 iPhone 18 Pro proxy) currently squeeze the reef aquarium into a narrow vertical column with a scaled-down reef layout and cramped controls. Rotating small mobile portrait screens 90 degrees clockwise keeps the aquarium in its natural landscape orientation while scaling UI chrome, fish labels, equipment, popovers, and dialogs cleanly for compact mobile heights—and matching physical mobile landscape without double-rotating.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Mobile portrait viewports (width <= 640px and portrait aspect) rotate the aquarium stage 90 degrees clockwise into landscape orientation with remapped safe-area insets and no hydration mismatch, while physical mobile landscape viewports stay unrotated and laptop viewports (1440x900) remain unchanged.
- [x] #2 Pointer picking, fish-link clicks, upper-water tap-to-feed, zoom-to-cursor, drag panning, pinch zoom, and HUD obstacle avoidance for fish labels map accurately between physical viewport coordinates and the rotated stage.
- [x] #3 Top-layer modal dialogs (Services and Settings), the demo stocking popover, fish inspect card, controls bar, zoom bar, fish captions, and aquarium equipment scale cleanly to fit mobile landscape screens without clipping or overlap.
- [x] #4 Wide landscape tank enclosure, sand bed, water surface, rear backdrop, depth haze, and light shafts seamlessly span ultrawide mobile landscape aspect ratios (such as 874x402) without edge gaps while preserving 1440x900 framing.
- [x] #5 Unit tests, typecheck, production build, and live Chrome WebGPU inspection at 402x874 and 1440x900 verify layout, rotation, modal usability, and zero console errors.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add shared viewport orientation and +90deg coordinate-mapping helpers in src/lib/viewport-orientation.ts with unit tests.
2. Wrap the aquarium scene and HUD in .aquarium-stage inside .page-shell, add viewport-fit=cover in __root.tsx, and implement pure-CSS +90deg rotation on mobile portrait (<= 640px and portrait aspect), remapped safe-area insets, top-layer rotated <dialog> modals, and container-query compact scaling for mobile landscape heights.
3. Update AquariumScene.tsx, fish-label-layout.ts, glass-enclosure.ts, aragonite-sand.ts, and aquarium.ts to use stage-aware pointer/pan/zoom/feed/HUD-obstacle coordinates, prevent small landscape viewports from triggering narrow portrait reef mode, and extend wide tank enclosure/sand/water/backdrop bounds cleanly for ultrawide mobile landscape ratios (e.g. 874x402) while keeping 1440x900 untouched.
4. Run full Vitest suite, typecheck, build, and visually verify live Chrome WebGPU renders at 402x874 (rotated portrait), 874x402 (physical landscape), and 1440x900 (laptop).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified: npm test (133/133 files, 1,416/1,416 tests), npm run typecheck (22 scripts), npm run build, git diff --check, and live Chrome WebGPU inspection at 402x874 (rotated +90deg -> 874x402 logical stage, tap-to-feed on rotated top edge, fish inspect card clear of zoom bar, top-layer rotated Services and Settings modals at 640x382 with 2-column form/picker), 874x402 (unrotated 0deg physical landscape with identical compact scaling and HUD obstacle dodging), and 1440x900 (unchanged desktop framing, 0 console errors/warnings).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Redesigned mobile viewport handling so portrait mobile screens (<= 640px and portrait aspect) rotate .aquarium-stage +90deg clockwise into a full landscape reef tank with remapped safe-area insets, matching top-layer rotated <dialog> modals, container-query compact scaling shared with physical mobile landscape, inverse rotated pointer/pan/zoom/feed/HUD-obstacle coordinate math, and seamless ultrawide tank enclosure/sand/water/backdrop bounds (1440x900 unchanged). Verified with 133/133 Vitest suites (1,416 tests), typecheck, production build, and live Chrome WebGPU inspection at 402x874, 874x402, and 1440x900 with 0 console errors.
<!-- SECTION:FINAL_SUMMARY:END -->
