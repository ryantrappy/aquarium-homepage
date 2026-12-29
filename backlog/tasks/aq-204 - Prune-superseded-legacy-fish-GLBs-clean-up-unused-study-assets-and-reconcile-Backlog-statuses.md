---
id: AQ-204
title: >-
  Prune superseded legacy fish GLBs, clean up unused study assets, and reconcile
  Backlog statuses
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:08'
updated_date: '2026-12-29 01:19'
labels:
  - assets
  - cleanup
  - maintenance
dependencies: []
documentation:
  - docs/rendering.md
  - docs/ASSET_NOTICES.md
priority: medium
type: chore
ordinal: 43000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
After upgrading starter, quartet, and original fish models across AQ-168, AQ-169, and AQ-189, several legacy fish-*.glb duplicates and unreferenced study files remain in the repository, and AQ-178 is still marked To Do on main despite PR #131 being merged. Cleaning these up shrinks repo/bundle weight and keeps provenance and Backlog tracking accurate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Audit all files under src/rendering/assets/fish/, src/rendering/assets/splat-fish/, and download_testing_copies/ to remove only provably unreferenced legacy duplicates while preserving every WebGPU and WebGL runtime dependency
- [x] #2 Update manifests, asset notices, and provenance documentation so every remaining bundled asset is verified CC0, CC-BY 4.0, or project-original ($0)
- [x] #3 Reconcile AQ-178 and any other stale merged Backlog task statuses cleanly via the Backlog CLI and confirm backlog doctor reports zero issues
- [x] #4 Verify WebGPU and WebGL rendering at 1440x900 and 402x874 and pass check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, full Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Remove provably unreferenced download_testing/ (24.1 MB, incl. CC-BY-NC-4.0 source), download_testing_copies/ (4.7 MB), and 6 superseded legacy fish-*.glb duplicates (7.9 MB) while preserving every WebGPU and WebGL runtime dependency. 2. Sync src/rendering/assets/fish/manifest.json, paired fish-*-inspection.json reports, fish-turning.test.ts, assets/fish/README.md, and proof/ASSET_NOTICES.md to the active $0 project-original studio-profile GLBs. 3. Reconcile stale AQ-178 status (To Do -> Done, merged in PR #131) via Backlog CLI and confirm backlog doctor reports zero issues. 4. Verify check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, full Vitest, build, and live WebGPU + WebGL at 1440x900 and 402x874.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Removed 36.7 MiB of unreferenced GLBs: download_testing/ (24.1 MiB, incl. CC-BY-NC-4.0 source), download_testing_copies/ (4.7 MiB), and 6 superseded 7-bone fish-*.glb duplicates (7.9 MiB). Updated assets/fish/manifest.json, paired inspection JSONs, README.md, ASSET_NOTICES.md, fish-turning.test.ts, and starter-fish-overrides.test.ts. Reconciled AQ-178 to Done (PR #131). Verified check-reef-asset-manifests.mjs (32 files), verify-fish-clip-player.mjs (--runtime and default), typecheck, 175/175 Vitest files, build, backlog doctor (0 issues), and live WebGPU + WebGL at 1440x900 and 402x874 with 0 console errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Pruned 36.7 MiB of unreferenced legacy/noncommercial fish GLBs while preserving all WebGPU and WebGL runtime dependencies, synced fish manifest/inspection reports/notices/tests to the active $0 studio-profile production GLBs, and reconciled stale Backlog task AQ-178 to Done. Verified with check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, full Vitest suite, build, backlog doctor, and live WebGPU/WebGL checks.
<!-- SECTION:FINAL_SUMMARY:END -->
