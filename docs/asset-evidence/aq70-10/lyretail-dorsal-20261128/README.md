# Lyretail dorsal contour

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.10, AQ-70.8
Owner: @root
Updated: 2026-11-28
Upstream: AQ-70.10, AQ-70.8, docs/fish-assets.md
Downstream: src/rendering/assets/splat-fish/blend/lyretail-anthias.blend, src/rendering/assets/splat-fish/lyretail-anthias.glb
-->

> [!NOTE]
> This review covers a localized contour edit to the installed lyretail anthias.

The dorsal crest now has a rounder high point and a gentler rear slope. The packed source contains 378 dorsal-height edits, including 42 points on the outer profile. Topology, UVs, vertex weights and the three packed images match the earlier Blender source. The runtime export has 9,739 triangles. Its encoded images, animation samplers and channels, joint list and inverse bind buffer match the previous export byte for byte.

The previous runtime SHA-256 is `5fe72b48864db8c66ac9a155c0f3fe17ecbff20e3a6fd45d5cf555a1d0cd082b`. The new runtime SHA-256 is `9f0401a7b9547b206aabb8fc7a13f833112eba3ad9944fd2d7d7cd20fa4a3579`. The height-to-length audit records 0.402421 against the existing reference of 0.4053. The source-pinned envelope analyzer gives the same 0.158133 clip radius and 0.464098 combined radius as the previous lyretail entry, at the runtime scale.

The 1440×900 DPR 1 before and after captures use seed 2026 and time 1.25. The earlier model is on the left. The revised model also rendered at phase 3.0 and in the tank overview with no failed assets or browser warnings or errors. [Contour comparison](comparison.jpg) · [Tank scale](overview.jpg).

The initial learning sync regenerated unrelated artifacts, including the reviewed chromis. The existing guide and unrelated outputs were restored before the fish-override sync, which preserves the chromis and refreshes the inspection and silhouette audit. Wider roster acceptance remains open.
