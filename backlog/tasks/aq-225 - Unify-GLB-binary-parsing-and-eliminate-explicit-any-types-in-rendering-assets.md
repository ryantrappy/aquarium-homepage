---
id: AQ-225
title: Unify GLB binary parsing and eliminate explicit any types in rendering assets
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 00:15'
updated_date: '2026-12-30 00:19'
labels:
  - code-quality
  - refactor
  - assets
dependencies: []
priority: medium
type: chore
ordinal: 58000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
All remaining non-generated explicit any types in src/ live inside src/rendering/assets/ (canonical-glb.ts, socket-inspector.ts, fish-clip-envelope.ts), which also duplicate low-level GLB header and JSON/BIN chunk decoding. Consolidating GLB decoding and strict glTF JSON types into a shared module improves type safety, reduces duplicated binary parsing, and simplifies asset validation maintenance.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add a shared strictly typed GLB/glTF parser module under src/rendering/assets/ with runtime validation of header magic, version, and JSON/BIN chunk boundaries
- [x] #2 Refactor canonical-glb.ts, socket-inspector.ts, and fish-clip-envelope.ts to use the shared parser with zero explicit any types remaining across non-generated src/ files
- [x] #3 Add unit tests covering valid GLB decoding and malformed header/chunk/accessor error handling
- [x] #4 Pass npm run typecheck, asset and rendering Vitest suites, and npm run build with zero behavioral regressions
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect canonical-glb.ts, socket-inspector.ts, and fish-clip-envelope.ts to capture exact GLB parsing semantics and glTF document shapes. 2. Create shared strictly typed src/rendering/assets/gltf-document.ts with runtime GLB magic/version/chunk bounds checks and typed glTF JSON interfaces. 3. Refactor all three asset modules to share parseGlbBuffer and strict types with zero explicit any in non-generated src/. 4. Add src/rendering/assets/gltf-document.test.ts and verify typecheck, Vitest, and production build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added src/rendering/assets/gltf-document.ts with strict glTF 2.0 JSON interfaces and validated parseGlbBuffer. Refactored canonical-glb.ts, socket-inspector.ts (removing duplicate GLB parse in readRockCollisionGeometry), and fish-clip-envelope.ts. Verified 0 remaining explicit any types across non-generated src/ TS/TSX files, check-socket-reports.mjs (12/12 left, 11/11 right), npm run typecheck, 6/6 Vitest files (85/85 tests + socket-report-freshness 6/6), and npm run build.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Unified GLB binary decoding and glTF 2.0 JSON typing in src/rendering/assets/gltf-document.ts and refactored canonical-glb.ts, socket-inspector.ts, and fish-clip-envelope.ts, eliminating all explicit any types from non-generated src/ files and removing a redundant GLB re-parse in readRockCollisionGeometry. Verified via gltf-document.test.ts, 85/85 asset/envelope tests, check-socket-reports.mjs, typecheck, and production build.
<!-- SECTION:FINAL_SUMMARY:END -->
