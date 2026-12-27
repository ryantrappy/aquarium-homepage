---
id: AQ-187
title: Remove private aquarium data when the server denies session access
status: Done
assignee:
  - '@root'
created_date: '2026-12-27 01:04'
updated_date: '2026-12-27 02:51'
labels:
  - privacy
  - reliability
  - telemetry
dependencies: []
documentation:
  - docs/external-sharing.md
priority: high
type: bug
ordinal: 28000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In isolated production Chrome sessions, a private network refresh returned 401 or 403 and the open aquarium kept private service links, network source labels and stale rates. Disk denial cleared that gauge alone. The initial service request can also resolve before session status and passive session fetches accept non-boolean flags.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Switch to the public aquarium on an explicit access denial from any private telemetry or configuration request. Remove private links, editing state, equipment and readings. Do not retry private polling while in demo mode.
- [x] #2 Require a verified session before showing private configuration, reject malformed permission flags and prevent stale requests from restoring private data. Keep ordinary transient refresh errors distinct from access denial.
- [x] #3 Test session ordering, expiration, data clearing and transient errors. Exercise an open private aquarium and Settings with 401 and 403, with read-only and authorized controls at both project sizes.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reproduce a rejected refresh, pending initial session and incorrect permission flag in isolated fixtures. Check the existing access and demo behavior.
2. Centralize access-denial handling and ensure only current requests can update the private view. Keep the signed-out roster and sign-in route usable.
3. Verify links, editing, equipment and polling after access loss and after a fresh authenticated load. Run the full tests, typecheck and production build.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced denied network responses keeping eight private links in an open settings session before the change. A delayed session allowed a private link to render early, and malformed string or inconsistent permissions also opened the private view. After the change, neither size requests configuration or equipment before access. All 13 session tests passed and four production denials cleared editing state, service links and the network display.

Verified 14 session tests, the 33-test equipment and session subset, all 1,515 tests in 138 files, 22 scripts, typecheck and production build. Backlog doctor found no cycles or duplicate IDs. Production Chrome at 1440×900 and 402×874 made no private requests while session status was pending or malformed. Isolated 401 and 403 equipment responses cleared links, labels, pump, editor and polling. Revisioned saves used v1 and v2, then removed the form on 401. Demo, private and read-only disk checks passed. Both coral previews rechecked access and removed the private link on visibility change.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-12-27 02:51
---
Root review. Verified the scoped service store, current-session response ordering, sign-in route, return to demo and retained device preferences. A 503 retained authorized access. An explicit denial discarded the open draft without changing the saved configuration. WebGPU and WebGL at both project sizes loaded 22 inhabitants and 47 GLBs with no browser warnings or errors in the main view. The diagnostic turntable reported a separate retired shadow setting.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Wait for valid permission flags before requesting settings and equipment, isolate service data across session changes, and clear the editor and private aquarium on denied responses. Recheck active sessions on tab return and retain local display choices. Documented the distinction between access denial and temporary outages.
<!-- SECTION:FINAL_SUMMARY:END -->
