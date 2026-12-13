# Montipora shelf revisions, December 2

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.11
Owner: @root
Updated: 2026-12-02
Upstream: docs/coral-blender-modeling-plan.md, docs/more-realistic-reef-guide.png
Downstream: src/rendering/assets/corals/custom-colonies/manifest.json
-->

> **Agent Context & Authority**
>
> Root’s review of the two installed Montipora models on their original mounts in the default aquarium.

The goal image shows a shallow, terracotta shelf immediately below the left crest. The revised whorl extends out over its attachment, with a turned-up lip and a shaded space under the leading plate. The tiered colony has four uneven fans, a shorter shared base and a muted plum surface. Both use original baked tissue, roughness, normals and contact shading. [Goal image](../../../more-realistic-reef-guide.png) · [Modeling plan](../../../coral-blender-modeling-plan.md)

![Original and revised Montipora in neutral light](tissue.jpg)

The first candidate had small holes at the ends of the whorl. The accepted revision corrects the shell winding, samples the curled ends more closely and reduces the lift as each wing narrows. The front and three-quarter images show the revised outline under the same studio setup. In each clay sheet the whorl is above the tiered shelf, with originals on the left. [Front clay](clay-front.jpg) · [Three-quarter clay](clay-three-quarter.jpg)

| Primary mount | Triangles before → installed | Installed GLB |
|---|---:|---:|
| Whorled plate, left island, `socket_plate_ledge_01` | 21,950 → 21,950 | 1,716,116 bytes |
| Tiered shelf, right island, `socket_plate_ledge_04` | 21,324 → 21,325 | 1,647,600 bytes |

## In the aquarium

The left shelf in the macro view now has distinct horizontal edges with a dark gap between them. Purple branches still cross it in the full view. The next placement review should compare that overlap with the exposed shelf in the reference. The revisions used the existing sockets, rotations and scales. In this crop the original is on the left.

![Mounted whorled plate in the left island before and after](left-shelf-mounted.jpg)

The review used the default two-island aquarium at 1440 × 900, DPR 1, seed 24301, frozen time 7 seconds and labels off. Baseline assets came from `e140505`. Only the two shelf GLBs were substituted for the trial. A fresh page load fetched both installed GLBs from the ordinary development server. Their SHA-256 digests matched the trial and built production files. Trial and installed PNGs matched byte for byte at both camera presets. Both presets reported 29 inhabitants and zero pending or failed assets. [Original overview](before-full-scene.jpg) · [Installed overview](installed-full-scene.jpg) · [Original macro](before-coral-macro.jpg) · [Installed macro](installed-coral-macro.jpg)

The overview submitted 641 draw calls in both captures. Triangles rose from 10,407,586 to 10,407,596. Frozen CPU render-call p95 was 3.10 ms before and 3.29 ms installed. Headless browser frame-interval p95 was 133.4 ms before and 150.0 ms installed. The wider frame-time target remains open. [Original measurements](before.json) · [Trial measurements](candidate.json) · [Installed measurements](installed.json)

Both packed sources reopened in Blender 5.2.3 with all three material textures embedded. Mesh validation requested no repairs. Six colony-specific tests and 128 tests covering the coral installer, reef assembly, mesh navigation, shader material and asset budgets passed. The production build succeeded. The [colony registry](../../../../src/rendering/assets/corals/custom-colonies/manifest.json) records the native, generator, override and packaged hashes.

The next modeling session starts with the orange foreground Acan in row 4 of the [plan](../../../coral-blender-modeling-plan.md).
