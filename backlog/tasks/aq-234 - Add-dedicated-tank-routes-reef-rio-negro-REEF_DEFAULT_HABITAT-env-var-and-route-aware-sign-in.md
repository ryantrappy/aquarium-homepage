---
id: AQ-234
title: >-
  Add dedicated tank routes (/reef, /rio-negro), REEF_DEFAULT_HABITAT env var,
  and route-aware sign-in
status: In Progress
assignee:
  - '@root'
created_date: '2026-12-31 15:12'
updated_date: '2026-12-31 15:18'
labels:
  - feature
  - routing
  - auth
dependencies: []
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Users want direct URLs to open either the Reef Tank or the Rio Negro biotope tank independently, a server environment variable to configure which tank loads by default on / (defaulting to reef when unset), and Authelia/proxy sign-in that works cleanly on both tank routes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Dedicated routes /reef and /rio-negro render the Reef Tank and Rio Negro Blackwater biotope tanks respectively
- [x] #2 REEF_DEFAULT_HABITAT (and optional VITE_REEF_DEFAULT_HABITAT) configures the default habitat on /, defaulting to reef when unset or invalid
- [x] #3 Sign-in links and reverse-proxy auth config preserve and return to the active tank route (/, /reef, /rio-negro), and API/session checks work identically on all routes
- [ ] #4 Unit tests, typecheck, production build, and live browser verification pass for /, /reef, and /rio-negro
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Extend habitat-preset.ts and server/runtime-config.ts with parseHabitatPreset, REEF_DEFAULT_HABITAT / VITE_REEF_DEFAULT_HABITAT, and route-aware habitat resolution.\n2. Extract shared route loader/shell and add /reef and /rio-negro TanStack Router routes.\n3. Make sign-in links and deploy/Caddyfile.aquarium route-aware (/login, /login/reef, /login/rio-negro) and wire REEF_DEFAULT_HABITAT into .env.example and compose files.\n4. Add/update tests, run typecheck, vitest, build, and verify /, /reef, and /rio-negro in browser.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified npm run build, npm run typecheck, full Vitest suite (197 files / 1,905 tests passed), and live production server (node .output/server/index.mjs) SSR + /api/auth/session checks for /, /reef, and /rio-negro under both unset REEF_DEFAULT_HABITAT (defaults to reef) and REEF_DEFAULT_HABITAT=rio-negro. Live Chrome browser verification timed out waiting for Chrome remote debugging approval.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added /reef and /rio-negro routes, REEF_DEFAULT_HABITAT (and VITE_REEF_DEFAULT_HABITAT) server default habitat configuration defaulting to reef, and route-aware sign-in URLs + Caddy forward-auth handlers (/login, /login/reef, /login/rio-negro). Verified via npm run build, npm run typecheck, 197/197 Vitest files (1,905 tests), and live production SSR/auth server checks.
<!-- SECTION:FINAL_SUMMARY:END -->
