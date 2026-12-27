---
id: AQ-205
title: >-
  Add GitHub Actions CI workflow for typecheck, asset manifest checks, clip
  verification, tests, and build
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:08'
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
- [ ] #1 Add a GitHub Actions workflow triggered on pull_request and push to main running npm ci, npm run typecheck, node scripts/check-reef-asset-manifests.mjs, node scripts/verify-fish-clip-player.mjs --runtime, npx vitest run, and npm run build
- [ ] #2 Configure Node version alignment and npm dependency caching so CI runs reliably and within reasonable duration
- [ ] #3 Verify workflow YAML syntax and confirm all included commands exit 0 cleanly on main
<!-- AC:END -->
