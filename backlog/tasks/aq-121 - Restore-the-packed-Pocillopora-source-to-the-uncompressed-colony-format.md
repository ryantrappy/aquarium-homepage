---
id: AQ-121
title: Restore the packed Pocillopora source to the uncompressed colony format
status: Done
assignee:
  - '@root'
created_date: '2026-12-12 04:02'
updated_date: '2026-12-12 04:06'
labels:
  - modeling
dependencies: []
type: bug
ordinal: 157000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Blender audit reproduced two existing coral package failures. The native file is Zstandard compressed and differs from the registered source hash. The raw export still agrees with the published registry. Preserve that art and the existing strict package checks.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The checked-in packed source opens in Blender and reproduces the registered override geometry, masks and images.
- [x] #2 Uncompressed source and registry agree, the runtime colony stays byte-identical, and both previously failing package tests pass.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Verify the losslessly expanded .blend opens and exports identical binary payloads. Keep the original GLB and omit local Blender scene preferences. Repackage the unchanged geometry with the project coral sync tool and verify idempotence and the full suite.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reopened the uncompressed source in Blender 5.2.3. Albedo, normal and roughness are packed. Re-export matched all 522,924 binary bytes and the JSON after excluding local Blender MCP preference fields. Kept the existing clean override. Coral sync changed only nativeSha256 in the registry. Runtime SHA-256 remains 0b4ec964ae632853d3a3fc3df8b5bb6cd48200228bdbcabd2a9e07813624fb89. Both package checks passed in the 1,131-test run.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Losslessly expanded the packed Pocillopora Blender source and refreshed its registry digest. The shipped coral and its inspection remain unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
