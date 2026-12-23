---
id: AQ-151
title: Add Flagtail grouper model and predation Easter egg
status: Done
assignee:
  - '@gemini'
created_date: '2026-12-19 15:33'
updated_date: '2026-12-19 15:48'
labels:
  - feature
  - modeling
dependencies: []
ordinal: 205000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user requested a PR adding a compact reef grouper model (Cephalopholis urodeta / Flagtail grouper, FishBase max 28 cm / 11 in TL) with a premade Blender predation animation and an opt-in predation setting where the grouper eats the smallest fish species (<= 2.75 in), temporarily making their domains inaccessible as a joke Easter egg (410 · Eaten / ERR_FISH_EATEN).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Flagtail grouper packed .blend, contract-valid single-clip GLB, studio WebP thumbnail, and premade strike clip JSON exist and pass asset/envelope/budget tests
- [x] #2 Catalog, scale reference, behavior profile, spawning tier, locomotion signature, optical profile, WebGPU polish, and provenance docs include flagtail-grouper
- [x] #3 Opt-in Enable grouper predation setting (off by default, localStorage-persisted) drives stalk, lunge, buccal-suction, premade strike clip playback, and gulp choreography
- [x] #4 Eaten services disappear from the tank, become unclickable 410 · Eaten items in Services with ERR_FISH_EATEN Digestive Name System Easter egg, show stomach contents on grouper inspect card, and restore cleanly on Restock or disabling predation
- [x] #5 All unit tests, typecheck, manifest checks, runtime clip check, production build, and live 1440x900 WebGPU browser verification pass; PR opened against main
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Branch feat/flagtail-grouper-predation off origin/main and track in Backlog. 2. Build original Flagtail grouper 11-bone rig, swim & strike clips, packed .blend, repacked shared-accessor GLB, strike JSON, and Cycles WebP thumbnail in Blender 5.2.3 LTS; visually inspect renders. 3. Wire catalog, scale, behavior, spawn, locomotion, optical, WebGPU polish, docs, and asset tests. 4. Add predation-settings, one-shot clip player support, grouper-strike-clip loader, and predation choreography engine with tests. 5. Wire aquarium.ts, index.tsx, AquariumScene, ServicesDialog, ServiceDock, ServiceManager, and CSS with toast, stomach contents, and 410 · Eaten Easter egg. 6. Run full test suite, typecheck, build, live 1440x900 WebGPU check, commit scoped files, push, and open PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified: build_fish_flagtail_grouper.py (Blender 5.2.3 LTS, 7382 tris, 11 bones, 1.27 MB GLB, 12.7 KB WebP, 2.67s strike JSON), verify-fish-clip-player.mjs --runtime (exit 0, maxCleanQuaternionError 2.22e-16), check-reef-asset-manifests.mjs (32 files verified), npm run typecheck (exit 0), npm run build (exit 0), live 1440x900 browser check (grouper rendered, predation toast appeared with zero overlap after moving toast to top: max(68px, ...), Services dialog 410 · Eaten no-href rows, ERR_FISH_EATEN banner, Restock tank restored links, test grouper removed & predation unchecked, 0 console errors). Note: browser sandbox reported canvas data-renderer attribute as empty string via its wrapper and did not expose raw console.warn messages; visual scene matched WebGPU lighting/caustics.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added original $0 Flagtail grouper (Cephalopholis urodeta) 3D model, rig, swim/strike animations, studio thumbnail, catalog/scale/behavior/WebGPU integration, opt-in Enable grouper predation setting, premade strike clip choreography, and 410 · Eaten / ERR_FISH_EATEN Digestive Name System Easter egg.
<!-- SECTION:FINAL_SUMMARY:END -->
