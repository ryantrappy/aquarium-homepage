# Chromis and lyretail membrane highlights

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.8
Owner: @root
Updated: 2026-11-28
Upstream: AQ-70.8, docs/fish-assets.md
Downstream: src/rendering/scene/fish-flex-material.ts, src/rendering/scene/fish-flex-material.test.ts
-->

> [!NOTE]
> This review covers localized lighting on the two installed unified fish meshes.

The material now uses the thin-fin region in rest space before the physical lighting pass. It broadens the highlight and reduces clearcoat, iridescence and sheen on the membranes, including the tail lobes. The diffuse contribution continues to use the fin pigment in the original maps. The two fish keep their opaque depth pass, installed meshes and swim clips.

The 1440×900 DPR 1 captures use seed 2026 and matched time 1.25. The comparison images show the previous shader on the left and the revised shader on the right. A second pose at time 3.0 rendered both fish without browser warnings, errors or failed assets. [Lyretail close-up](lyretail.jpg) · [Chromis close-up](chromis.jpg) · [Tank scale](overview.jpg).

The selected dorsal samples show mean encoded luma reductions from 112.44 to 110.99 for the lyretail and from 87.37 to 86.02 for the chromis. The sampled eye patches are pixel-identical. The lyretail's angular dorsal contour and the full roster material acceptance remain open.
