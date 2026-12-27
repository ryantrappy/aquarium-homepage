---
id: AQ-170
title: Add Spotted garden eel (Heteroconger hassi) sand-burrow colony species
status: Done
assignee:
  - '@gemini'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 13:33'
labels:
  - modeling
  - behavior
  - webgpu
  - species
dependencies: []
documentation:
  - docs/reef-fish-roster.md
  - docs/fish-behavior-design.md
  - docs/asset-contract.md
priority: low
type: feature
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Completed biological research (`AQ-46`) recommended the spotted garden eel (*Heteroconger hassi*) as the highest-priority future species addition because a swaying sand-burrow colony brings distinct life and silhouette contrast to the open foreground aragonite sand bed without crowding mid-water swim lanes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Author and sync a `$0` original Blender model, rig, PBR maps, and `600x400` WebP thumbnail for `spotted-garden-eel` and register it in the species catalog and asset manifests.
- [x] #2 Anchor garden eels tail-first in open foreground sand burrow sites clear of live rock, corals, and invertebrates, swaying smoothly with the current and making brief plankton-picking strikes rather than free-swimming.
- [x] #3 Retract eels smoothly tail-first into their sand burrows when a large fish, predator, startle event, or nearby pointer disturbance approaches, then gradually re-emerge; freeze cleanly on Pause and `prefers-reduced-motion`.
- [x] #4 Support selecting `spotted-garden-eel` for services or display-only entries with clickable occlusion-aware labels, automated tests, and WebGPU/WebGL verification at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Authored zsh original Blender 5.2.3 LTS spotted garden eel (Heteroconger hassi) model, 9-bone tail-to-head armature, garden_eel_burrow_sway clip, 1024px ivory polka-dot/blotch PBR maps, and 600x400 WebP thumbnail. Built foreground aragonite sand-burrow colony placement (clear of rock/coral/clam footprints for desktop and mobile), current-coupled sway and periodic plankton-picking strikes, per-eel sand-line clipping (WebGPU TSL + WebGL clippingPlanes), tail-first startle/predator/pointer retraction with Pause freeze and gradual re-emergence, and Follow-Cam Foraging/Sheltering inspection states. Verified with npm run typecheck, 158/158 Vitest files (1,677 tests), clip-player and manifest checks, production build, and live Chrome WebGPU Max at 1440x900 and 402x874 (0 console errors).
<!-- SECTION:FINAL_SUMMARY:END -->
