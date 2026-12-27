---
id: AQ-204
title: >-
  Prune superseded legacy fish GLBs, clean up unused study assets, and reconcile
  Backlog statuses
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:08'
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
- [ ] #1 Audit all files under src/rendering/assets/fish/, src/rendering/assets/splat-fish/, and download_testing_copies/ to remove only provably unreferenced legacy duplicates while preserving every WebGPU and WebGL runtime dependency
- [ ] #2 Update manifests, asset notices, and provenance documentation so every remaining bundled asset is verified CC0, CC-BY 4.0, or project-original ($0)
- [ ] #3 Reconcile AQ-178 and any other stale merged Backlog task statuses cleanly via the Backlog CLI and confirm backlog doctor reports zero issues
- [ ] #4 Verify WebGPU and WebGL rendering at 1440x900 and 402x874 and pass check-reef-asset-manifests.mjs, verify-fish-clip-player.mjs --runtime, typecheck, full Vitest, and build
<!-- AC:END -->
