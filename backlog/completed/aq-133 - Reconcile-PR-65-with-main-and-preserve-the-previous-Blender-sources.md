---
id: AQ-133
title: Reconcile PR 65 with main and preserve the previous Blender sources
status: Done
assignee:
  - '@root'
created_date: '2026-12-13 01:43'
updated_date: '2026-12-13 01:49'
labels:
  - integration
  - assets
dependencies: []
documentation:
  - docs/asset-evidence/reef-realism-20261212/README.md
ordinal: 169000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep the newer Reef Fresh work active where branches overlap, and preserve the competing Blender files from main with _bak in their filenames.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Integrate main c4a9530 with PR 65 and resolve Git conflicts in favor of the newer reef where possible.
- [x] #2 Keep the newer native and runtime assets active and verify each of the four _bak.blend files against the original main blob.
- [x] #3 Run tests, typecheck, production build and matched laptop rendering checks before pushing the merge.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Use a local merge with explicit conflict choices. Preserve independent compatible fixes and evidence, check both asset lineages, and verify the result against the AQ-132 visual checkpoint.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reviewed the merge of c4a9530 into 0f05921. Resolved all 57 conflicted paths. Retained newer active models, lighting, layout, materials and focus behavior. Preserved four main Blender files with _bak suffixes and verified source and backup blob IDs against both parents. Each reopened in an isolated Blender process with one mesh and 3, 3, 3 or 6 packed maps. Kept main evidence and compatible clip math, scanned sand and measured legacy perches. Refreshed the measurements, matched the lighting test to the newer settings and retained the authored legacy arch without scatter. The final Max and Standard images at 1× and the 2× reef without labels, zoom and reset matched AQ-132 byte for byte. Legacy loaded all five inhabitants. Pause, reduced motion, resume and both dialogs worked.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Reconciled PR 65 with main while preserving the active Reef Fresh assets and adding four byte-identical, packed Blender archives. All 1,169 tests, typecheck and production build passed. Matched renders and native file verification are documented with the reef evidence.
<!-- SECTION:FINAL_SUMMARY:END -->
