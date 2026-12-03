# Live-rock base with the livestock in view

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.13
Owner: @root
Updated: 2026-12-02
Upstream: docs/more-realistic-reef-guide.png, src/rendering/scene/reef-layout.ts
Downstream: AQ-59, AQ-70.13
-->

![Original tank on the left, revised tank on the right](comparison.jpg)

| View | Original at `018c194` | Revised |
|---|---|---|
| Full tank | [Original](before-full-scene.jpg) | [Revised](final-full-scene.jpg) |
| Left foreground | [Original](before-coral-macro.jpg) | [Revised](final-coral-macro.jpg) |

Both captures show the default 1440 × 900 tank at pixel ratio 1 with seed 24301, 7 seconds of simulation time and 29 inhabitants. Fish positions respond to the new habitat geometry. Both views finished loading with all inhabitants resolved. The full view rendered 656 draw calls and 11,044,916 triangles before and after. [Capture data](review.json)

The left foundation’s vertical multiplier fell from 2.00 to 1.76 and the right from 3.10 to 2.12. The right crest now sits below the schooling water. The central span is easier to see, and the orange Acan stands out against a darker pocket beneath the left ledge. Areas of steep, continuous rock and the fish’s glossy highlights are still visible against the [goal image](../../../more-realistic-reef-guide.png).

The rock material retains the baked cavity map, shades the lower faces more quietly and projects photographic limestone detail across the tops and sides. The low rubble uses the same material at the sand line. Two mushroom groups were refitted to supported rock faces. The moray moved upward within the shortened right passage to preserve its clearance over sand. Tests cover all ten face colonies, the exposed eel head, clownfish host access and the fitted fish sweeps. The larger tang meets a coral envelope at the left cave entrance, while the smaller cave traversal remains clear.

The grayscale mineral variation, ambient occlusion and relief come from Rob Tuytel’s *Coral Ground 02*. The single local texture is 1024 × 1024. [Source asset](https://polyhaven.com/a/coral_ground_02) · [CC0 license](https://polyhaven.com/license) · [Channel provenance and hashes](../../../../src/rendering/assets/corals/textures/coral-ground-detail.json)
