---
id: AQ-166
title: Restrict the disk reservoir to private aquariums
status: Done
assignee:
  - '@root'
created_date: '2026-12-26 14:30'
updated_date: '2026-12-26 14:36'
labels:
  - telemetry
  - demo
dependencies: []
documentation:
  - docs/external-sharing.md
  - AGENT_TASKS.md
priority: high
type: bug
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The public demo and signed-out reef still poll disk capacity and can show configured disk names. The disk route also skips the same private-access check applied to CPU and network equipment. Keep local and authorized use intact.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Public and signed-out requests return the same private-access status as the other equipment before reading or listing disks.
- [x] #2 Pending or unavailable access and demo views do not poll, show or retain disk readings. Authorized viewers can still select a disk, all disks or Hidden.
- [x] #3 Regression coverage and local production browser checks verify private and demo behavior.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reproduce the unexpected demo request with a local configured disk, then cover access and polling transitions in tests.
2. Reuse private equipment authorization at the route and gate the reservoir hook and display on confirmed access.
3. Verify both production viewports with signed-out and private sessions, plus read-only handling and source changes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root audit reproduced a disk request and a visible reservoir in the signed-out production demo at 1440×900 and 402×874. The CPU and network equipment remained hidden.

Before the change the endpoint test returned HTTP 200 for a signed-out user and the hook test recorded an unexpected fetch. Both now pass. The hook drops stale data and stops on 401 and 403. A live Standard WebGPU production check used an isolated disk fixture and a saved scope. Signed-out proxy and read-only loads made zero telemetry requests and had no reservoir or setting. The respective disk endpoints returned 401 and 403 with no-store. Authorized sessions returned 200 and changed between the fixture, all disks and Hidden on both target sizes.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-26 14:36
---
Root review passed. No read or list calls on denial, a canceled in-flight sample cannot restore prior values, and the local preference survives. Verified 1,439 tests across 135 files, typecheck, build, diff check and five production browser sessions without console errors.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Kept disk sources and readings private in the demo using the existing equipment policy. API tests and browser fixtures verified signed-out, read-only, private and revoked access.
<!-- SECTION:FINAL_SUMMARY:END -->
