---
id: AQ-158
title: Gate telemetry and internal links behind auth with public demo mode
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-23 01:59'
updated_date: '2026-12-23 02:07'
labels:
  - feature
  - auth
  - frontend
  - backend
dependencies: []
ordinal: 211000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Unauthenticated visitors should not see homelab hardware telemetry (CPU temperature thermometer and network circulation pump) or internal service links. Instead, unauthenticated sessions should present a public demo aquarium pointing to popular sites (GitHub, Google, YouTube, Wikipedia, etc.) with controls to choose a number of fish ordered from most common reef species plus a Max fish checkbox to stock all fish and invertebrates.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 CPU temperature thermometer and network circulation pump are hidden from the aquarium view, not polled, hidden in Settings, and rejected by their API endpoints (401/403) unless authenticated
- [x] #2 Unauthenticated sessions never receive internal or saved links from reef-config.json and instead show a public demo aquarium linking to popular sites such as GitHub, Google, YouTube, Wikipedia, and Internet Archive
- [x] #3 Authenticated users see their saved internal links, CPU temperature thermometer, circulation pump, and full service editing controls
- [x] #4 Demo mode provides a fish-count selector that picks reef fish in order of most common species and a Max fish checkbox that adds all reef fish and invertebrates
- [x] #5 Automated unit/API tests, typecheck, production build, and live 1440x900 browser verification pass for both unauthenticated demo and authenticated states
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add src/lib/demo-services.ts defining all 18 fish ordered by reef commonality plus all 4 invertebrates with popular public site links and localStorage-backed DemoStockingPrefs. 2. Gate /api/telemetry/cpu-temperature, /api/telemetry/network-traffic, and /api/config server-side via src/server/auth.ts so unauthenticated/read-only requests get 401/403 on telemetry and public demo config on /api/config without leaking reef-config.json. 3. Gate AquariumThermometer, NetworkPump, their polling hooks, and Settings panels behind authenticated access in src/routes/index.tsx and ServiceManager.tsx. 4. Add DemoStockingControls (number-of-fish slider ordered by most common + Max fish checkbox for all fish and inverts) in both a compact live demo popover and Settings. 5. Update docs and add unit/API/component tests plus live 1440x900 browser checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified with npm test (131/131 files, 1,397/1,397 tests including demo-services.test.ts, DemoStockingControls.test.tsx, auth.test.ts, -config.test.ts, -cpu-temperature.test.ts, -network-traffic.test.ts, NetworkPump.test.tsx, ServiceManager.test.tsx), npm run typecheck (22 scripts), npm run build, git diff --check, and live 1440x900 Chrome WebGPU verification against a production build with REEF_AUTH_MODE=proxy. Unauthenticated checks confirmed 401 on CPU/network telemetry endpoints, zero client telemetry polling, hidden thermometer and circulation pump, zero internal links leaked from reef-config.json, live fish-count adjustment (5 -> 9 in most-common species order), Max fish checkbox stocking all 18 fish + 4 invertebrates (22 total) and restoring prior count on uncheck, and 0 console errors. Authenticated checks via Remote-User proxy confirmed internal links, live 45.5°C thermometer, live Homelab LAN circulation pump, and full Settings controls with 0 console errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Gated CPU temperature thermometer, network circulation pump, and saved internal links behind authenticated access; unauthenticated sessions now serve a public demo aquarium pointing to popular websites with a most-common fish-count selector and a Max fish checkbox for all 18 fish and 4 invertebrates. Verified with 1,397 passing tests, typecheck, production build, and live 1440x900 Chrome WebGPU inspection in both unauthenticated and authenticated modes.
<!-- SECTION:FINAL_SUMMARY:END -->
