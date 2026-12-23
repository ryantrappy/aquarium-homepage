---
id: AQ-154
title: Add interactive fish feeding to the reef aquarium
status: Done
assignee:
  - '@root'
created_date: '2026-12-20 15:43'
updated_date: '2026-12-23 19:08'
labels:
  - feature
  - behavior
  - rendering
  - ui
dependencies: []
type: feature
ordinal: 208000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Visitors can observe the living reef aquarium and open homelab service links, but cannot interact with the fish as pets by feeding them. Adding realistic reef-aquarium feeding brings the tank to life with sinking pellets and fluttering flakes, surface splash ripples, and species-authentic foraging across swimming fish, schoolmates, and sand-bed invertebrates without obstructing service links or weakening pause, reduced-motion, or collision safety.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A compact, aquarium-themed Feed button in the scene controls (plus the F keyboard shortcut and tapping the upper water surface when unzoomed) drops a pinch of reef food into the tank without cluttering the view or obstructing fish links.
- [x] #2 Food morsels include sinking marine pellets and fluttering reef flakes with underwater surface entry ripples and micro-bubbles, rendered cleanly in WebGPU and WebGL with zero draw cost when idle and natural dissolution after settling on the sand.
- [x] #3 Swimming service fish, visual schoolmates, and benthic invertebrates react with species-aware feeding behavior (smooth damped turning, obstacle-safe routing via habitat clearance checks, mouth-tip interception, subtle bite crumbs, and satiation sharing) while fixed cave residents remain anchored and predation/startle/focus priorities are preserved.
- [x] #4 Pause, hidden-tab, and prefers-reduced-motion states freeze all food physics, ripples, and feeding fish motion cleanly and disable new feed triggers cleanly while remaining keyboard accessible.
- [x] #5 Automated unit, component, lifecycle, typecheck, and production build checks pass, and live 1440x900 native WebGPU plus WebGL fallback verification confirms natural food rendering, fish consumption, HUD clearance, and zero console errors.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Implement deterministic feeding physics and species-aware pursuit/bite simulation in src/rendering/scene/feeding.ts with unit tests.
2. Build instanced procedural pellet, flake, surface-ripple, and micro-bubble/crumb visuals in src/rendering/scene/feeding-visuals.ts compatible with WebGPU and WebGL.
3. Integrate feeding controller, visuals, ray-projected drop coordinates, and smooth pose handoff into src/rendering/scene/aquarium.ts.
4. Add compact accessible Feed control, keyboard F shortcut, upper-water click drop, and polite live-region status in src/routes/index.tsx, src/components/AquariumScene.tsx, src/components/Icons.tsx, and src/styles/aquarium.css.
5. Add automated tests across simulation, visuals, React component, and aquarium lifecycle; run full vitest, typecheck, and build.
6. Verify live feeding visually and interactively on 1440x900 native WebGPU and WebGL fallback, finalize AQ task, commit scoped files, push branch, and open PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-22 Backlog audit sync: feeding mechanics, instanced visuals, Feed control, F shortcut, and pause/reduced-motion freezes are merged on main (54697c4) and verified via vitest (feeding.test.ts 10/10, feeding-visuals.test.ts 2/2, AquariumScene.test.tsx 48/48, aquarium-lifecycle.test.ts 66/66), typecheck, build, and 1440x900 Chrome WebGPU HUD inspection (0 console errors). Kept In Progress pending Root finalization of AC #5 WebGL fallback live click confirmation.

2026-12-23 Backlog finalization on main (c3aa566): verified all 5 ACs with Root's 2026-12-22 WebGPU + WebGL live Feed/F/upper-water check (AGENT_TASKS.md), full npm test (131/131 files, 1,398 tests including feeding.test.ts 10/10, feeding-visuals.test.ts 2/2, AquariumScene.test.tsx, aquarium-lifecycle.test.ts 66/66), npm run typecheck (22 scripts), and npm run build. Marked Done with user permission.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Shipped interactive reef fish feeding (Feed button, F shortcut, upper-water click, instanced pellets/flakes/ripples/bubbles, species-aware obstacle-safe pursuit, and pause/hidden/reduced-motion freezes) across WebGPU and WebGL (merged in 54697c4, verified in PR #116 and full 1,398-test suite on main).
<!-- SECTION:FINAL_SUMMARY:END -->
