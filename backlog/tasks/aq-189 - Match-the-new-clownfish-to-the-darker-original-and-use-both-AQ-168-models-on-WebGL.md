---
id: AQ-189
title: >-
  Match the new clownfish to the darker original and use both AQ-168 models on
  WebGL
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 13:28'
updated_date: '2026-12-27 13:55'
labels:
  - modeling
  - rendering
  - assets
dependencies: []
documentation:
  - docs/photorealism-reference.md
  - src/rendering/proof/ASSET_NOTICES.md
priority: high
type: enhancement
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The owner approved the original clownfish and sailfin on both renderers and requested the deeper orange and black of the earlier clownfish. PR 138 supplies both new models but still serves the two noncommercial study meshes on WebGL. Its CI also reports a regression in the sailfin material. Integrate and test the supplied models without reauthoring the meshes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use the project-made AQ-168 clownfish and sailfin on both renderers. Exclude the study meshes from the shipped assets and keep the unrelated fallback choices intact.
- [x] #2 Compare equal-light poses and bring the clownfish orange and dark areas close to the earlier appearance without dulling white bars, catchlights, or other fish. Verify both renderers.
- [x] #3 Preserve sailfin eye and scale roughness, fin motion, measured scale, anemone hosting and clickable links. Verify the actual assets, both project viewports, production build, typecheck and tests.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Compare old and new macro views with identical light and camera, check the new maps and reproduce the failing material test.
2. Tune the new clownfish locally, use the same two approved assets on both renderers, correct the sailfin material and align validation checks and provenance.
3. Inspect the production tank on WebGPU and WebGL at both project sizes. Verify close-ups, interactions, actual output assets and the full test suite. Publish as a follow-up to the model PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Captured matching 1440×900 Chrome macro poses at 0.20, 0.71 and 0.94 seconds with fixed Max lighting. Median warm-region luma on an 8-bit scale fell from 56 to 48 on WebGPU and from 92 to 78 on WebGL, with median neutral-band luma within one level. Images are in docs/asset-evidence/aq189. Production output contained one copy of each original and none of six downloaded or test-copy GLBs by hash. The production demo loaded 47 models with 22 links, both species activated their own destinations, field guides and reset worked, and Pause and Resume held and advanced the scene at 402×874 and 1440×900 on WebGPU and WebGL. No production browser warnings or errors. All 1,670 tests, 22 script checks, typecheck, production build, 32 manifest files and 22 animation checks passed.

Integration check against PR 141 at 47fc667. Preserved the newer quartet profiles, reused its matching sailfin and fin calibrations and kept both approved original models on both renderers. The fixed garden eel still participates in all clip checks and no longer counts in arch-transit measurements. All 1,681 tests, 23 clip checks, 32 manifest files, 22 script checks, typecheck and build passed. Confirmed one copy of each original across 147 built GLBs, no source or study duplicates. Retested all 23 service links present, 48 GLBs, selected both new fish and checked inspector, reset and pause on both renderers at both project sizes. No production warnings or errors. AQ-190 tracks the measured public demo startup overrun.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 13:45
---
Root review. Reproduced PR 138's mapped sailfin roughness failure and kept that regression test unchanged. Verified the authored shoulder positions, measured membrane spans and both edges for straight and turning strokes. Corrected shader profiles to match the indexed meshes. The new clip clears the tested anemone approach. The conservative full turn plus flex bound remains blocked, as documented. The WebGL public demo's first three GLBs exceed the 3.5 MiB loading budget, separately from the historical EXAMPLE_SERVICES fixture. Track the loading policy separately.
---

author: @root
created: 2026-12-27 13:48
---
Root integration review. The newer upstream PR 141 contains the same mapped sailfin roughness and both fin span corrections. Reconcile the three conflicts against 47fc667 on the owned follow-up branch, retain all quartet and eel changes, refresh the runtime measurements and retest before updating the PR base. The public demo loading budget is a separate follow-up.
---

author: @root
created: 2026-12-27 13:55
---
Root accepted the integration. The measured 17-swimmer packet and full production checks are current with the garden-eel branch. Both model paths and all unrelated fallback choices were checked.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Apply a selective deeper red-orange to the new clownfish. Both renderers load the supplied AQ-168 models and pivot the fins at their authored shoulders. Preserve neutral bands and sailfin roughness, measure the new rigs and correct asset provenance without changing the artwork.
<!-- SECTION:FINAL_SUMMARY:END -->
