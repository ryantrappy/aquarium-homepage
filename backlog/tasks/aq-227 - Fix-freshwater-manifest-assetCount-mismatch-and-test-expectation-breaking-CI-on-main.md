---
id: AQ-227
title: >-
  Fix freshwater manifest assetCount mismatch and test expectation breaking CI
  on main
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 00:25'
updated_date: '2026-12-30 00:28'
labels:
  - ci
  - rio-negro
  - tests
dependencies: []
priority: high
type: bug
ordinal: 59000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
CI has been failing on main and PRs #169-#175 because src/rendering/assets/freshwater/manifest.json kept assetCount=14 after AQ-218 added the final 3 Rio Negro species (bringing assets to 17), and src/rendering/scene/rio-negro-habitat.test.ts hardcoded 14 instead of deriving the expected count from RIO_NEGRO_SPECIES plus RIO_NEGRO_HARDSCAPE_URLS.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Update src/rendering/assets/freshwater/manifest.json assetCount to 17 matching its 17 registered assets
- [x] #2 Update src/rendering/scene/rio-negro-habitat.test.ts to assert manifest.assetCount equals manifest.assets.length and matches RIO_NEGRO_SPECIES.length + Object.keys(RIO_NEGRO_HARDSCAPE_URLS).length
- [x] #3 Verify the complete CI workflow passes locally (typecheck, check-reef-asset-manifests, verify-fish-clip-player --runtime, full Vitest suite, and production build)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Update freshwater/manifest.json assetCount from 14 to 17. 2. Update rio-negro-habitat.test.ts to assert manifest.assetCount and manifest.assets length dynamically against RIO_NEGRO_SPECIES + RIO_NEGRO_HARDSCAPE_URLS and verify every species is registered. 3. Run the entire .github/workflows/ci.yml pipeline locally (typecheck, check-reef-asset-manifests, verify-fish-clip-player --runtime, full Vitest suite, and production build) and open PR targeting main.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Synced freshwater/manifest.json assetCount from 14 to 17 and updated rio-negro-habitat.test.ts to derive expected assetCount from RIO_NEGRO_SPECIES + RIO_NEGRO_HARDSCAPE_URLS and assert every Rio Negro species ID is registered. Verified complete CI workflow locally: npm run typecheck, check-reef-asset-manifests.mjs (32 files), verify-fish-clip-player.mjs --runtime, full npx vitest run --maxWorkers=2 (190/190 files, 1,837/1,837 tests), and npm run build all exited 0.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Fixed CI failure on main caused by stale assetCount=14 in src/rendering/assets/freshwater/manifest.json and hardcoded 14 assertion in src/rendering/scene/rio-negro-habitat.test.ts after AQ-218 completed all 13 Rio Negro species (17 total freshwater assets). Verified full CI pipeline (190/190 Vitest files, typecheck, manifests, clip player, build) passes cleanly.
<!-- SECTION:FINAL_SUMMARY:END -->
