---
id: AQ-213
title: Archive obsolete comparison images without losing current reef references
status: Done
assignee:
  - '@root'
created_date: '2026-12-28 23:50'
updated_date: '2026-12-28 23:51'
labels:
  - assets
  - cleanup
  - documentation
dependencies: []
priority: medium
type: task
ordinal: 51000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The owner asked to clear old unused comparison images and put before and after views in the PRs. Two superseded static OpenPencil previews and ten historical numbered reef frames are independent of the build and current reference artwork.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Identify specific obsolete images with a reference and design-source audit, preserving product assets, current references and all linked PR evidence.
- [x] #2 Remove only the identified unused previews and numbered renders, retaining a permanent historical link from the reef workspace.
- [x] #3 Verify no dangling references in current tracked text or package sources, verify the retained images and record both archive and retained examples for review.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Check the image audit against current Git references and embedded OpenPencil files. 2. Pin the historical renders to their last reviewed revision and remove only obsolete exports. 3. Check the file list, retained assets, README link and documentation references before opening a dedicated stacked PR.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
An audit of 887 image files and 1,406 tracked text files identified two obsolete design previews with no consumers. The ten earlier numbered renders had one history-only reference. Root repeated the tracked text search and checked both editable .fig archives. All 12 old blobs match the pinned revision 0908f95d2a87a08156a59c98831a060cf74ce5d2. After removal the ten current render deliverables still match the README, contain valid PNG signatures and have no diff.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-28 23:51
---
Root review. Compared the deleted set with the explicit 12-file allowlist and viewed the final archived frame beside the retained comparison. All current artwork, linked captures, editable designs, Blender sources, exports and runtime files are untouched. git diff --check passes.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Removed 26,326,994 bytes of obsolete previews and numbered render history from the working tree. The reef README now links to the permanent Git archive. The PR displays a pinned historical image alongside the current render.
<!-- SECTION:FINAL_SUMMARY:END -->
