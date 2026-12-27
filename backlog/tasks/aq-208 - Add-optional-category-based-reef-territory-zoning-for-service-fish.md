---
id: AQ-208
title: Add optional category-based reef territory zoning for service fish
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-27 15:09'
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
- [ ] #1 Add an opt-in territory-zoning toggle in Settings (off by default, saved locally) that maps distinct service categories deterministically across reef regions without overriding habitat-bound species like hosting clownfish, moray, cleaner shrimp, or garden eels
- [ ] #2 Apply territory preference as a gentle swimming bias rather than hard walls so fish still cruise naturally, avoid obstacles cleanly, and respond to feeding and startles
- [ ] #3 Add deterministic unit tests verifying category-to-zone bias and habitat-resident exemptions
- [ ] #4 Verify visually at 1440x900 and 402x874 on WebGPU Max with zero console errors
<!-- AC:END -->
