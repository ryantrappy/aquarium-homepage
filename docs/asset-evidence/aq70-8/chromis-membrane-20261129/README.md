# Blue-green chromis fin lighting

<!-- AGENT_DOC_METADATA
Category: Evidence / Visual Integration
Status: Active
Authority: Evidentiary
Backlog: AQ-70.8, AQ-107
Owner: @root
Updated: 2026-11-29
Upstream: docs/fish-assets.md, docs/asset-evidence/aq107/root-review-20261115/README.md
Downstream: src/rendering/scene/fish-flex-material.ts
-->

The chromis mesh follows the existing painted profile, and the albedo already contains fin ray detail. The new material uses a directional-light approximation on the thin membrane to soften the bright dorsal and tail rims. The dorsal and tail share the existing rest-space mask. The eye, body finish, opacity, depth write and picking behavior stay with the original material path.

![Matched chromis school poses with the original finish on the left and the revised fins on the right](comparison.jpg)

The seed-2026 comparisons were captured at 1440×900 DPR 1, at 1.25 and 3 seconds. In the isolated upper fish, the sampled dorsal luma falls from 92.63 to 85.82. The tail changes more subtly, from 92.57 to 91.98. The eye and mid-flank samples are pixel-identical. The whole tank and both macros had 12 inhabitants, with no failed assets or browser warnings or errors. The thin-tissue lighting approximation retains the existing opaque silhouette and colored ray texture.

A native pointer click at (720, 303) on the linked fish opened its inspect card and exposed the configured service link.

[One fish at larger scale](detail.jpg)

The installed GLB has SHA-256 `d6726e912529e8b0f67ad3aade405644d30af1becb400ca323e9ffbf8992b84a`, which matches the current manifest. The earlier AQ-107 report records a different encoded file SHA from its original review. The current installed file's canonical fingerprint `c2783f7f6237ea6aef3caeef7ac91552d302baf9d615f1800c05bab252775623` matches the current no-write regeneration of the pinned 139 × 83 recipe. The regeneration verifies 24,220 triangles, 12,175 vertices and the retained rig and texture fingerprints. This material change leaves the installed GLB byte-for-byte intact.

Roster-wide fin transmission and the original fish material rubric remain open.
