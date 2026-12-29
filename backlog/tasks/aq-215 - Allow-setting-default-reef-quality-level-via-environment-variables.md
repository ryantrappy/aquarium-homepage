---
id: AQ-215
title: Allow setting default reef quality level via environment variables
status: Done
assignee:
  - '@root'
created_date: '2026-12-29 06:38'
updated_date: '2026-12-29 06:49'
labels:
  - feature
  - config
  - webgpu
  - deployment
dependencies: []
priority: high
type: feature
ordinal: 52000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Allow homelab and Docker operators to configure the default aquarium graphics quality tier (standard, medium/high, or max) via runtime and build-time environment variables (REEF_DEFAULT_QUALITY / VITE_REEF_DEFAULT_QUALITY) so every client opens in the desired quality without URL query strings, while still supporting ?reefQuality= query overrides and an optional per-device Settings Graphics Quality selector.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Resolve server runtime REEF_DEFAULT_QUALITY (and build-time VITE_REEF_DEFAULT_QUALITY fallback) cleanly during SSR/boot so browsers load the configured default quality with zero flash or extra round-trip
- [x] #2 Preserve strict precedence: ?reefQuality= query parameter > per-device Settings quality preference > REEF_DEFAULT_QUALITY env var > VITE_REEF_DEFAULT_QUALITY > standard
- [x] #3 Add an accessible Graphics quality control in Settings (Server default, Standard, Medium, Max) that updates the scene cleanly and documents REEF_DEFAULT_QUALITY in docker-compose.yml, Dockerfile, and docs/deployment.md
- [x] #4 Verify live Before (standard default) vs After (REEF_DEFAULT_QUALITY=max server boot & Settings selector) on WebGPU at 1440x900 and 402x874, keep WebGL fallback unaffected, and pass typecheck, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add shared quality-settings helper and server runtime-config helper reading REEF_DEFAULT_QUALITY with VITE_REEF_DEFAULT_QUALITY fallback. 2. Inject serverDefaultQuality via SSR route loader (and meta tag) with strict precedence (?reefQuality > localStorage > REEF_DEFAULT_QUALITY > VITE_REEF_DEFAULT_QUALITY > standard). 3. Wire resolved quality into AquariumScene and createAquarium with clean remount/disposal on live Settings switches. 4. Add accessible Graphics quality radio fieldset in Settings using Modern Web Guidance patterns. 5. Update Docker/Compose/.env.example/README/deployment docs. 6. Run typecheck, Vitest, build, and live WebGPU + WebGL browser verification.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented runtime REEF_DEFAULT_QUALITY and build-time VITE_REEF_DEFAULT_QUALITY default quality configuration injected cleanly at SSR via TanStack Start createServerFn loader, strict precedence (?reefQuality > per-device Settings > REEF_DEFAULT_QUALITY > VITE_REEF_DEFAULT_QUALITY > standard), accessible native-radio Graphics quality selector in Settings, clean WebGPU/WebGL canvas remount & disposal on live switches, and updated Docker/Compose/.env.example/README/docs/deployment.md. Verified live on two Nitro production servers built from the identical .output/ bundle (port 4315 unset -> standard 2160x1350 with 0 HQ fetches; port 4316 REEF_DEFAULT_QUALITY=max -> max 2880x1800 with 21 HQ assets and 0 standard liverock fetches; live Settings switch to Medium -> 2160x1350 persisted in localStorage; ?reefQuality=standard override beats both localStorage and env; mobile 402x874 max -> 1748x804; WebGL fallback -> 0 errors). Full typecheck, Vitest, build, and backlog doctor passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added REEF_DEFAULT_QUALITY / VITE_REEF_DEFAULT_QUALITY default quality configuration with SSR injection, strict override precedence, accessible Settings Graphics quality selector, and Docker/deployment docs.
<!-- SECTION:FINAL_SUMMARY:END -->
