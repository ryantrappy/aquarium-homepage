---
id: AQ-205
title: >-
  Add GitHub Actions CI workflow for typecheck, asset manifest checks, clip
  verification, tests, and build
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:08'
updated_date: '2026-12-27 23:15'
labels:
  - ci
  - testing
  - maintenance
dependencies: []
priority: high
type: chore
ordinal: 44000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Automated checks currently rely on manual local execution before opening PRs. Adding a GitHub Actions CI workflow ensures every pull request and push to main automatically verifies TypeScript types, script syntax, reef asset manifests, fish animation clips, unit tests, and the production build.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add a GitHub Actions workflow triggered on pull_request and push to main running npm ci, npm run typecheck, node scripts/check-reef-asset-manifests.mjs, node scripts/verify-fish-clip-player.mjs --runtime, npx vitest run, and npm run build
- [x] #2 Configure Node version alignment and npm dependency caching so CI runs reliably and within reasonable duration
- [x] #3 Verify workflow YAML syntax and confirm all included commands exit 0 cleanly on main
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Update .github/workflows/ci.yml to trigger on pull_request, push to main, and workflow_dispatch with PR-only concurrency cancellation, preserving Node 24 alignment, npm caching, webp system dependency, and the existing status check job name.
2. Execute the full verification sequence: npm ci, npm run typecheck, node scripts/check-reef-asset-manifests.mjs, node scripts/verify-fish-clip-player.mjs --runtime, npx vitest run --maxWorkers=2, and npm run build.
3. Validate YAML syntax and run all post-install CI commands cleanly in the isolated worktree, then record verification evidence on AQ-205 and commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root resumed after the prior session's quota stop. Local run of the full CI sequence on c305234: js-yaml parse ok; npm run typecheck 0; check-reef-asset-manifests 0 (32 files); verify-fish-clip-player --runtime 0; npx vitest run --maxWorkers=2 0 (160 files, 1,690 tests); npm run build 0. Dropped the push trigger for the nonexistent gemini_control branch; cancel-in-progress only for pull requests so main runs always finish. Node 24 + npm cache retained.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
CI workflow now runs npm ci, typecheck, reef asset manifest check, runtime fish clip verification, Vitest (2 workers) and production build on pull requests, pushes to main and manual dispatch, with Node 24 and npm caching. Verified every command exits 0 locally on main (1,690 tests); GitHub run on the PR confirms.
<!-- SECTION:FINAL_SUMMARY:END -->
