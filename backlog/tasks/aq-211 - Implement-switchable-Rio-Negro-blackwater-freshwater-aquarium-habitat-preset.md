---
id: AQ-211
title: Implement switchable Rio Negro blackwater freshwater aquarium habitat preset
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 15:10'
updated_date: '2026-12-29 06:26'
labels:
  - feature
  - habitat
  - webgpu
  - modeling
dependencies:
  - AQ-210
documentation:
  - docs/requirements.md
priority: low
type: feature
ordinal: 49000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Once the Rio Negro blackwater roster and habitat plan (AQ-210) is completed, implement a selectable freshwater tank preset in Settings alongside the default Reef Tank so users can switch between a photorealistic coral reef and a tannin-amber Rio Negro flooded-forest biotope.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Add a habitat preset selector in Settings (Reef Tank default, Rio Negro Blackwater) saved cleanly without losing or corrupting existing service links
- [x] #2 Build the $0 original Rio Negro freshwater WebGPU scene with tannin-stained optical attenuation, submerged driftwood roots, leaf litter, fine sand, matching lighting, and initial planned native freshwater species
- [x] #3 Keep Reef Tank appearance, performance, and WebGL fallback completely unaffected when Reef mode is active
- [x] #4 Verify switching between presets disposes GPU resources cleanly with zero console errors at 1440x900 and 402x874, and pass typecheck, Vitest, and build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Follow Modern Web Guidance for accessible Settings Habitat Preset radio selector (Reef Tank default vs Rio Negro Blackwater, localStorage + ?habitat= override, preserving all user service links). 2. Author 100% original $0 Blender 5.2.3 LTS Rio Negro hardscape/botanical GLBs (rn-buttress-root-left, rn-galhada-branch-right, rn-surface-root-curtain, rn-leaf-litter-kit) and 6 core MVP native species (heckel-discus, rio-negro-angelfish, cardinal-tetra, rummy-nose-tetra from studio profiles + procedural adolfos-cory & starlight-bristlenose). 3. Implement WebGPU blackwater optical preset (CDOM Beer-Lambert attenuation, warm cognac backdrop/haze, golden-amber canopy shafts, calmer ripples, amber humic motes, zero reef bubbles, quartz silica sand tint) and clean habitat preset switching with full GPU disposal while keeping Reef Tank & WebGL fallback 100% untouched. 4. Verify live Before vs After WebGPU Max at 1440x900 & 402x874, repeated reef<->rio-negro switching with 0 console errors, typecheck, Vitest, and production build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified: npm run typecheck (22 scripts), check-reef-asset-manifests.mjs (32 files), verify-fish-clip-player.mjs --runtime, 15 targeted Vitest suites (213/213 passed), npm run build, backlog doctor; live WebGPU Max at 1440x900 & 402x874 2x DPR (Before Reef Tank unchanged, After Rio Negro Blackwater with golden canopy shafts, cognac CDOM optics, pale quartz sand, 149 curled leaf-litter instances, gnarled buttress/galhada roots, all 6 MVP species, preserved service links + field-guide inspect card), 6 consecutive reef<->rio-negro switches with flat GPU memory (83/96 reef, 70/111 rio-negro) and 0 console errors, and WebGL fallback (?renderer=webgl&habitat=rio-negro) cleanly retaining Reef Tank unchanged with 0 console errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented switchable Rio Negro Blackwater freshwater aquarium habitat preset on WebGPU (Reef Tank default & WebGL fallback unchanged) with accessible Settings radio selector, 10 original $0 Blender 5.2.3 LTS GLBs (6 native Rio Negro species + 4 modular igapo root/leaf-litter kits), CDOM Beer-Lambert cognac-tea optical shader uniforms, and verified zero-leak preset switching at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
