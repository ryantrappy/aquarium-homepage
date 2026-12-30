---
id: AQ-224
title: Separate growing Acropora tips from mature branch tissue in the WebGPU reef
status: Done
assignee:
  - '@root'
created_date: '2026-12-30 00:12'
updated_date: '2026-12-30 00:23'
labels:
  - webgpu
  - reef
  - coral
dependencies: []
references:
  - 'https://commons.wikimedia.org/wiki/File:Staghorn-coral-1.jpg'
  - docs/more-realistic-reef-guide.png
documentation:
  - AGENT_TASKS.md
type: enhancement
ordinal: 60000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The branching colonies currently look like pastel rods across the crown with sparse pale specks. Compare against live Acropora with denser radial cups and short pale growth at the end of individual branches. Preserve the current colony identity under the aquarium lights.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Identify growth at individual ends, including lower and lateral branches. Mature stalks have varied tissue, readable cup relief and shaded bases. Preserve the supplied source assets.
- [x] #2 Compare two matched WebGPU views and close-ups against real Acropora. Check daylight, actinic and Standard as well as Max without adding instability or changing the other tank.
- [x] #3 Exercise production controls and five links. Keep WebGL working and verify tests, asset checks, typecheck and build.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Compare real staghorn and table corals with fixed close-ups of the raised branch surfaces.
2. Use existing branch geometry and authoring cues to place localized new growth, corallites and tissue variation in WebGPU.
3. Review the result at both sizes, verify illumination and motion, and run renderer, asset and production checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root compared Bonaire staghorn and Acropora hyacinthus photographs with the frozen crown and macro. Confirmed lateral and lower tips with a false-colour mask. Reduced an overly broad white band and large bright cup marks, then added fine tissue between cups. At (365,140) 188 × 151 in the macro view saturation decreased from 0.502 to 0.315, with display luminance 0.297 to 0.295. Both required sizes, Max, Standard, actinic, sunset and advancing time rendered without errors. Rio matched within one byte in 10 of 5,184,000 pixels. Production WebGPU desktop, phone and Standard plus WebGL phone retained five links, settings and pause/resume. Source assets were unchanged. Typecheck, build, manifest, clips, 1,828 tests and diff check passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
WebGPU detects the growing ends of individual branches from the local geometry and keeps mature tissue and individual radial cups visible. Supplied meshes, fallback and other tank are preserved. Matched before and after captures for desktop, phone and a 2× crop are in docs/asset-evidence/aq224/.
<!-- SECTION:FINAL_SUMMARY:END -->
