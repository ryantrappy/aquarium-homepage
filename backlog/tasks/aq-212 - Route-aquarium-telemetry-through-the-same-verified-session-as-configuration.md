---
id: AQ-212
title: Route aquarium telemetry through the same verified session as configuration
status: Done
assignee:
  - '@root'
created_date: '2026-12-28 13:22'
updated_date: '2026-12-28 13:28'
labels:
  - auth
  - deployment
  - regression
dependencies: []
documentation:
  - docs/external-sharing.md
priority: high
type: bug
ordinal: 50000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A signed-in user returns to the public demo after clicking Sign in. The deployed proxy checks session and config, but misses equipment polls. Any of those 401 responses correctly invalidates a private session. The published proxy example also omits the optional identity paths.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Reproduce signed-in session loss locally with the missing telemetry matcher and verify stable access after fixing that matcher.
- [x] #2 Provide a checked Caddy example and concise recovery steps covering sign-in, session, config and every equipment route without trusting browser-supplied identities.
- [x] #3 Retain genuine access expiry, public demo behavior and write protection, with automated regression coverage. Leave server configuration and deployment to the owner.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Check the live redirect and read the scoped matcher. Exercise a local production build with a simulated identity service and the incomplete rule.
2. Supply a validated proxy example with ordered header stripping, optional identity for private APIs and enforced login. Document a one-line correction for the old matcher.
3. Exercise the corrected route, signed-out access, login return and genuine denial. Run the auth and build checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The live signed-out session advertises /login, and a public GET redirected to the Authelia portal with /login as the return path. The read-only aquarium handler inspection showed verification for /api/config and /api/auth/session only. No server changes. Against an isolated production build, Caddy 2.11.9 and a synthetic identity provider, omitting telemetry reproduced the demo reset at 1440×900 and 402×874. Each initial equipment feed returned 401. With the corrected matcher, the private view and Settings stayed available until the identity provider explicitly expired the session. The next denied poll cleared the view and stopped polling.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-28 13:28
---
Root review. Caddy validation and formatting passed. Confirmed both login redirects, query forwarding, an authorized revision-guarded PUT and signed-out behavior for portal 302, 401 and 403. All three authorized equipment endpoints returned 200. All 61 focused tests and all 1,728 tests, typecheck and production build passed. The live correction and signed-in verification stay with the owner.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Provided an importable Caddy route, a one-line upgrade for older matchers, and a regression guard covering every equipment endpoint. Reproduced the live symptom and confirmed recovery and real expiry locally. Preserved fail-closed handling in the app.
<!-- SECTION:FINAL_SUMMARY:END -->
