# Photogrammetry sand in the aquarium

<!-- AGENT_DOC_METADATA
Category: Evidence / Visual Integration
Status: Active
Authority: Evidentiary
Backlog: AQ-70.12
Owner: @root
Updated: 2026-11-29
Upstream: docs/requirements.md, docs/photorealism-reference.md
Downstream: src/rendering/scene/aragonite-sand.ts, src/rendering/scene/aquarium.ts
-->

The sand bed uses a color, OpenGL normal and roughness set derived from ambientCG Ground052. All three arrive before the material switches from its procedural fallback. The existing world-space sampling, contact shading, ripple profile, rubble and shared caustic projection remain in use. [Source, license and exact map hashes](../../../../src/rendering/assets/substrate/README.md)

![Matched sand detail with the procedural original on the left and scanned grain on the right](comparison.jpg)

The 1440×900 DPR 1 comparisons use seed 2026 at 1.25 seconds. The top row is the default overview and the lower row is the rock-sand contact preset, cropped to show texture. Both scan frames settled with 12 inhabitants, all three sand textures reported in browser resource timing and no asset failures or browser warnings. The foreground retains its light color and shows more irregular grain and local relief between caustic ridges. The three image responses total 536,998 encoded body bytes. Unit coverage exercises successful installation, partial failure and disposal during a pending request.

Current visual evidence covers the laptop preset. Frame-time and portrait rubric acceptance remain open.
