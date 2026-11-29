# Watchman goby dorsal fin shading

<!-- AGENT_DOC_METADATA
Category: Evidence / Visual Integration
Status: Active
Authority: Evidentiary
Backlog: AQ-70.8, AQ-70.10
Owner: @root
Updated: 2026-11-28
Upstream: docs/fish-assets.md, src/rendering/scene/fish-flex-material.ts
-->

The saved watchman goby has the two dorsal lobes visible in its lateral reference. A section through the existing Blender mesh showed that the rear lobe is already thin. The runtime material now uses the measured rest-space envelope of the two dorsal lobes to reduce gloss near their rims and retain warm pigment. The unified mesh uses its existing atlas, depth behavior and animation.

![Goby dorsal fins at two matched poses, with original on the left and revised shading on the right](comparison.jpg)

Both rows use the same 1440×900 DPR 1 fish macro, seed 2026, at 1.25 and 3.00 seconds. At each phase all changes above one RGB level were within the dorsal region at `[688, 421, 756, 435)`. There were 425 and 421 changed pixels, respectively. The sampled eye was pixel-identical in both pairs. The matched overview had 135 changes above one RGB level, confined to the fish's dorsal region. The reviewed frames reported zero failed assets and no browser warnings or errors. This establishes localized optical refinement. The full roster fin transmission and art reviews remain open.
