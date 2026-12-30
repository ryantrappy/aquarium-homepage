---
id: AQ-217
title: >-
  Add Blood red fire shrimp (Lysmata debelius) and Blue tuxedo sea urchin
  (Mespilia globulus) reef micro-fauna
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 06:38'
updated_date: '2026-12-29 13:48'
labels:
  - feature
  - webgpu
  - modeling
dependencies: []
priority: high
type: feature
ordinal: 54000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Enrich the living reef tank with two iconic $0 original Blender 5.2.3 LTS invertebrates: velvet-crimson Blood red fire shrimp (Lysmata debelius) with white spotted carapace and gently swaying snow-white antennae perched beneath live-rock arches, and Blue tuxedo sea urchin (Mespilia globulus) with royal-blue ambulacral bands, radiating spines, and subtle rubble camouflage slowly grazing coralline rock faces.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author and persist $0 original Blender 5.2.3 LTS models (packed .blend, overrides, synced invertebrates/manifest.json, 600x400 Cycles WebP thumbnails) for invertebrate-blood-red-fire-shrimp and invertebrate-blue-tuxedo-urchin
- [x] #2 Register both species in the Reef catalog, fish-scale, behavior profiles, and Settings fish picker with authentic rock-perch / benthic grazing animation that freezes cleanly on Pause and reduced motion
- [x] #3 Keep WebGL compatibility fallback and existing reef species/budgets untouched with zero console errors
- [x] #4 Verify live Before/After WebGPU Max at 1440x900 and 402x874 against real-world reference photos and pass typecheck, manifest checks, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Author zsh original Blender 5.2.3 LTS models for Blood red fire shrimp (Lysmata debelius) and Blue tuxedo sea urchin (Mespilia globulus) with packed .blend, overrides, inspection JSONs, and 600x400 Cycles WebP thumbnails. 2. Visually QA Cycles renders against real-world reef photography and iterate until accurate. 3. Sync via scripts/sync-invertebrate-override.mjs and integrate into fish.ts, fish-behavior.ts, fish-scale.ts, fish-models.ts, demo-services.ts, ASSET_NOTICES.md, and docs/fish-scale-reference.md. 4. Verify live WebGPU Max at 1440x900 & 402x874, WebGL fallback, typecheck, manifest checks, Vitest, and build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Built and persisted 2 original $0 Blender 5.2.3 LTS reef invertebrates (invertebrate-blood-red-fire-shrimp: 3,904 tris, 13 joints, clip fire_shrimp_rock; invertebrate-blue-tuxedo-urchin: 13,510 tris, 7 joints, clip tuxedo_urchin_graze), refined urchin spine density & translucent tube feet after Cycles QA, synced via scripts/sync-blender-override.mjs --invertebrate --learn-guide, and wired into fish.ts, fish-behavior.ts, fish-scale.ts, fish-models.ts, species-locomotion-extensions.ts, schooling-navigation.ts, fish-inspection.ts, fish-spawn.ts, reef-food-physics.ts, demo-services.ts, docs, and tests. Verified full typecheck, scripts:check, check-reef-asset-manifests, 187/187 Vitest files, production build, and live WebGPU Max (1440x900 & 402x874), Pause freeze, Settings 3D preview, Field Guide close-up follow, and WebGL fallback (0 console errors).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added original $0 Blender 5.2.3 LTS Blood red fire shrimp (Lysmata debelius) and Blue tuxedo sea urchin (Mespilia globulus) reef invertebrates with full persistence, catalog/behavior/scale/feeding integration, tests, and live WebGPU Max & WebGL verification.
<!-- SECTION:FINAL_SUMMARY:END -->
