---
id: AQ-208
title: Add optional category-based reef territory zoning for service fish
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:09'
updated_date: '2026-12-29 01:05'
labels:
  - behavior
  - ui
  - ux
dependencies: []
documentation:
  - docs/fish-behavior-design.md
  - docs/requirements.md
priority: low
type: feature
ordinal: 47000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Services can now be organized with optional Categories (AQ-179). Offering an opt-in territory-zoning preference lets fish in the same category gently prefer swimming near a shared reef region (left island, central arch, or right island) so homelab groupings become spatially intuitive at a glance.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add an opt-in territory-zoning toggle in Settings (off by default, saved locally) that maps distinct service categories deterministically across reef regions without overriding habitat-bound species like hosting clownfish, moray, cleaner shrimp, or garden eels
- [x] #2 Apply territory preference as a gentle swimming bias rather than hard walls so fish still cruise naturally, avoid obstacles cleanly, and respond to feeding and startles
- [x] #3 Add deterministic unit tests verifying category-to-zone bias and habitat-resident exemptions
- [x] #4 Verify visually at 1440x900 and 402x874 on WebGPU Max with zero console errors
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add opt-in localStorage + query-override preference helper and pure deterministic category-to-reef-territory resolver (left island -1, central arch 0, right island +1) with explicit exemptions for habitat-bound species (hosting clownfish, snowflake moray, cleaner shrimp, garden eels) in src/lib/territory-zoning.ts. 2. Apply preferredTerritorySector as a gentle swimming-sector bias inside motion.ts (chooseLateralSector + sampleFreeWaterTarget soft preference, never hard walls, keeping obstacle avoidance, feeding, and startles untouched) and wire setTerritoryZoningEnabled through aquarium.ts, AquariumScene.tsx, index.tsx, and ServiceManager.tsx Tank interaction settings. 3. Add deterministic unit tests for category-to-zone mapping, gentle bias, and habitat-resident exemptions. 4. Verify live on WebGPU Max at 1440x900 and 402x874 plus WebGL fallback with Before/After captures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified live on Chromium WebGPU Max (1440x900 and 402x874, 2x DPR) with categorized services (Home -> Left island, Infra -> Central arch, Media -> Right island, plus Pi-hole Ocellaris clownfish tagged Home remaining nestled inside its right rose BTA anemone), Settings toggle and live legend, and WebGL fallback with 0 console errors. Evidence committed under docs/asset-evidence/aq208/. Passing typecheck, 4 Vitest suites (190/190), and build.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added opt-in Category reef territories (src/lib/territory-zoning.ts deterministic region mapping and habitat-bound exemptions, gentle swimming bias in motion.ts/aquarium.ts with zero hard walls, and accessible switch + live legend in ServiceManager). Verified with 190/190 Vitest tests, typecheck, build, and live Before/After captures at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
