---
id: AQ-155
title: 'Reduce Flagtail grouper predation frequency to a 50:50 check every 45 seconds'
status: Done
assignee:
  - '@root'
created_date: '2026-12-22 14:43'
updated_date: '2026-12-22 14:45'
labels:
  - behavior
  - predation
dependencies: []
type: enhancement
ordinal: 209000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When opt-in Flagtail grouper predation is enabled, the current controller starts hunting after 4.5 s and retries every 11 s (or 4.5 s after an aborted stalk) with 100% probability, making small fish disappear too quickly. Lowering predation to a 50:50 chance checked every 45 seconds makes ambushes feel occasional and surprising rather than relentless.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Predation checks occur every 45 seconds of eligible active time with a 50% (0.5) probability of starting a stalk, resetting a full 45-second interval on a failed roll, completed strike, aborted stalk, or cancelled hunt.
- [x] #2 createPredationController accepts an optional random source defaulting to Math.random so runtime behavior is probabilistic while tests remain deterministic.
- [x] #3 Unit tests cover the 45-second interval, 50:50 probability boundary, missed-roll cooldown reset, post-strike/abort/cancel cooldown resets, and existing stalk/strike/gulp choreography.
- [x] #4 Full automated tests, typecheck, and production build pass; changes are committed cleanly on a dedicated branch and opened as a PR against main.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Branch fix/grouper-predation-cadence off origin/main and track work in Backlog.
2. Update src/rendering/scene/predation.ts with HUNT_CHECK_INTERVAL_S = 45, HUNT_TRIGGER_CHANCE = 0.5, aligned cooldown constants, optional random injector, and full 45 s cooldown resets across missed rolls, completed strikes, aborted stalks, and cancelled hunts.
3. Update and expand src/rendering/scene/predation.test.ts with deterministic RNG coverage for cadence, probability boundary, missed rolls, and existing strike choreography.
4. Run focused tests, full test suite, typecheck, and production build.
5. Finalize Backlog task, commit scoped files, push branch, and open PR against main.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified: npx vitest run src/rendering/scene/predation.test.ts src/lib/predation-settings.test.ts (2 files, 13/13 passed), npm run typecheck (tsc --noEmit + 22 scripts passed), npm test (125 files, 1,366/1,366 tests passed), npm run build (client/SSR/Nitro passed), git diff --check (exit 0).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Lowered Flagtail grouper predation likelihood to a 50:50 check (HUNT_TRIGGER_CHANCE = 0.5) every 45 seconds (HUNT_CHECK_INTERVAL_S = 45), resetting a full 45-second interval on missed rolls, completed strikes, aborted stalks, cancelled hunts, restocks, and re-enables, with optional RNG injection defaulting to Math.random. Verified with 9 unit tests in predation.test.ts, full 1,366-test suite, typecheck, and production build.
<!-- SECTION:FINAL_SUMMARY:END -->
