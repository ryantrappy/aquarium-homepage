---
id: AQ-226
title: >-
  Fix Rio Negro species identity leaks across Services modal, fish links,
  audio/feed copy, and live field-guide activities
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 00:19'
updated_date: '2026-12-30 00:35'
labels:
  - rio-negro
  - code-quality
  - ux
  - a11y
dependencies: []
priority: medium
type: bug
ordinal: 59000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In Rio Negro Blackwater mode, several UI and inspection surfaces still display Reef species metadata (fish link titles/ARIA descriptions say Yellow tang on a Heckel discus, the Services quick-launcher displays reef fish thumbnails and names, toolbar audio/feed announcements hardcode reef copy, and fish-inspection.ts falls through to generic Cruising for all 13 Rio Negro species). Adding a shared habitat-aware species resolver and Rio Negro activity rules eliminates duplicated lookup logic and gives the Rio Negro tank authentic end-to-end UX and accessibility parity.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add a shared pure habitat species display resolver (src/lib/habitat-species.ts) used across AquariumScene, ServicesDialog/ServiceDock, and habitat copy helpers without mutating saved Reef service configs
- [x] #2 Display authentic Rio Negro species names, thumbnails, search matches, and accessible titles/ARIA labels on fish links, Services modal rows, ambient audio toggle, and feed announcements when Rio Negro mode is active while keeping Reef Tank copy unchanged
- [x] #3 Add authentic biological live activity classification for all 13 Rio Negro species in src/rendering/scene/fish-inspection.ts (Schooling, Grazing, Foraging, Sheltering, Patrolling, Feeding) and pass presentation species ID cleanly
- [x] #4 Add unit/component tests, pass typecheck, Vitest, and build, and capture live Before/After WebGPU Max screenshots (Services modal + Rio Negro field-guide Follow card) at 1440x900 and 402x874 with 0 console errors
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Run modern-web-guidance accessibility check and inspect getFishInspectionInfo in aquarium.ts. 2. Create shared pure src/lib/habitat-species.ts resolving display species (Reef vs Rio Negro) and habitat-aware UI/audio/feed copy without mutating saved service configs. 3. Wire habitatPreset & display species resolution into AquariumScene.tsx, ServicesDialog.tsx, ServiceDock.tsx, and src/routes/index.tsx. 4. Add authentic biological live activity rules for all 13 Rio Negro species in src/rendering/scene/fish-inspection.ts and ensure aquarium.ts passes presentationSpeciesId. 5. Add unit/component tests, verify typecheck/Vitest/build, and capture live WebGPU Max Before/After screenshots at 1440x900 and 402x874 (0 errors).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added shared pure src/lib/habitat-species.ts (display species map + habitat UI copy) and wired it across AquariumScene, ServicesDialog, ServiceDock, FishFigure, index.tsx, and fish-inhabitants.ts (refreshFishLink now uses presentationSpeciesId). Added authentic biological live activity rules for all 13 Rio Negro species + Cupid eartheater sand-sifting state in fish-inspection.ts and aquarium.ts. Verified live WebGPU Max Before/After at 1440x900 and 402x874 (Services modal 'In the Rio Negro', all 7 fish links showing native Rio Negro species titles, 'Ambient blackwater sound', live Follow Field Guide card, and unchanged Reef Tank parity) with 0 console errors. Passed typecheck, 6 Vitest suites (incl. aquarium-lifecycle.test.ts), and production build.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Fixed Rio Negro species identity leaks across fish links (refreshFishLink + AquariumScene), Services modal/quick-launcher (ServicesDialog + ServiceDock), ambient audio/feed announcements, and live field-guide activities for all 13 Rio Negro species via shared src/lib/habitat-species.ts and fish-inspection.ts rules. Verified via unit/component tests, typecheck, build, and live Before/After WebGPU Max QA at 1440x900 and 402x874 (0 console errors).
<!-- SECTION:FINAL_SUMMARY:END -->
