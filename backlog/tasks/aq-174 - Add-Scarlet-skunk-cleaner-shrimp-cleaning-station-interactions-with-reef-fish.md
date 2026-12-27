---
id: AQ-174
title: Add Scarlet skunk cleaner shrimp cleaning-station interactions with reef fish
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-26 22:43'
labels:
  - behavior
  - simulation
  - fish
dependencies: []
documentation:
  - docs/fish-behavior-design.md
  - docs/behavior-runtime-contract.md
  - docs/habitat-navigation-core-contract.md
priority: medium
type: feature
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The tank already includes an animated Scarlet skunk cleaner shrimp (*Lysmata amboinensis*) and completed multi-species cleaning research (`AQ-47`), yet invertebrates and swimming fish currently never interact. Adding natural cleaning-station visits brings authentic reef symbiosis to life using existing models.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Register a collision-checked `cleaningStation` anchor near the perched `scarlet-skunk-cleaner-shrimp` whenever that species is stocked.
- [x] #2 Allow compatible client swimmers (`lyretail-anthias`, `yellow-tang`, `blue-tang`, `copperband-butterflyfish`) to occasionally visit the station, hold a calm hovering pose clear of solid rock/corals while the shrimp rocks and inspects, and depart naturally (including occasional brief startle/jolt endings).
- [x] #3 Preempt cleaning interactions immediately on fish link clicks, startles, feeding drops, predation hunts, Pause, or removal of either inhabitant so no animal becomes stuck or clips geometry.
- [x] #4 Add deterministic simulation tests covering single-client occupancy, preemption, and return to roaming, plus live WebGPU verification at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented Scarlet skunk cleaner shrimp (Lysmata amboinensis) cleaning station interactions with compatible reef fish (yellow tang, blue tang, copperband butterflyfish, lyretail anthias). Added collision-checked cleaningStation anchor derivation, rock-obstacle approach detouring, calm low-speed hovering (<0.14 m/s) with upward solicitation pitch and gentle shrimp swaying/antenna reach, calm/early/client-jolt endings, immediate preemption on fish clicks/feeding/predation/pause/focus, and zero WebGL visual regression. Verified with typecheck, full Vitest suite (134/134 test files), production build, and live Chrome WebGPU Max inspection at 1440x900 and 402x874 against real Lysmata amboinensis photographic references.
<!-- SECTION:FINAL_SUMMARY:END -->
