# Four Blender colonies for the reef terraces

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-122, AQ-70.11, AQ-70.13
Owner: @root
Updated: 2026-12-12
Upstream: docs/photorealism-reference.md, docs/requirements.md
Downstream: src/rendering/scene/reef-fresh.ts
-->

[Before](before-1440.png) shows the original desktop. [Desktop](reef-1440.png) and [phone](reef-402.png) show the same seeded scene after placement. The reef now holds 23 standalone mounts. The open arch, host anemone and right-hand cave remain in place.

## Art review

All four are original aquarium project artwork. Blender 5.2.3 LTS built each colony in a separate empty scene. Each native file reopened with two embedded 4096 × 2048 PNGs, a camera, three studio lights and two render levels of subdivision. The portraits use Cycles at 1800 × 1350 with denoising. The web meshes retain the control geometry, continuous seam normals, surface pigment, tangent-space normal maps and four growth mask channels. These are stony colonies with pinned skeletons.

| Blender portrait | Position and detail | Triangles | Standard GLB | Max GLB |
| --- | --- | ---: | ---: | ---: |
| [Honeycomb scroll](scroll.jpg) | Right slope above the anemone. Six fluted leaves curl around a buried foot. | 49,020 | 659,052 B | 28,585,308 B |
| [Mint candy cane](candy.jpg) | Left ledge below the plate. Twenty-two fleshy heads with radial ridges and distinct mouths. | 59,664 | 407,692 B | 27,567,356 B |
| [Lagoon chalice](chalice.jpg) | Lower left wall above the sand. Rippling blue tissue with warm eyes and a pale rim. | 24,528 | 734,564 B | 30,643,744 B |
| [Citrine Acropora](brush.jpg) | Lit crest behind the central polyps. Tapered branches with pale cupped tips. | 93,542 | 826,172 B | 29,510,120 B |

The initial scroll showed too much central support. An extra forward leaf and slimmer internal branches cover it. The first Acropora had stretched texture marks. Tighter spacing along the branch and actual cup geometry improved its close-up. Root reviewed these renders before mounting.

## Placement and verification

All pivots are inside the terraced rock. Front rays for the three wall colonies and a vertical ray for the branching colony measured 0.0034–0.0187 local units of burial on Standard and 0.0042–0.0174 on both higher tiers. The chalice foot begins 0.063 units below the mesh origin. Moving its crown 0.052 units along the growth axis clears the ridge without detaching the base. Desktop and phone checks used 1440 × 900 and 402 × 874, seed 24301, time 0.25, full-scene preset. The five example service anchors moved, froze with Pause and appeared in Services. Settings opened and the focused tang opened the intended destination with the request intercepted locally on both sizes.

## Rebuild

The [custom registry](../../../src/rendering/assets/corals/custom-colonies/manifest.json) binds the packed source, override, generator, shared builder, inspection and synced output to each identifier. Run from the repository root with Blender and glTF Transform CLI 4.5.1 on PATH. The optional CORAL_PREVIEW directory receives standalone PNG renders. Review them before updating runtime assets.

```bash
set -e
work=$(mktemp -d)
export CORAL_PREVIEW="$work"
for id in reef-turbinaria-honeycomb reef-caulastraea-mint reef-echinophyllia-lagoon reef-acropora-citrine
do
  blender -b --python-exit-code 1 -P "src/rendering/modeling/build_${id//-/_}.py"
  node scripts/sync-blender-override.mjs --coral "$id" --learn-guide
  gltf-transform resize "src/rendering/assets/corals/custom-colonies/$id.glb" "$work/resize.glb" --width 1536 --height 768
  gltf-transform webp "$work/resize.glb" "$work/maps.glb" --quality 88
  gltf-transform draco "$work/maps.glb" "$work/$id.glb" --quantize-position 14 --quantize-texcoord 14 --quantize-normal 12
done
```

After review, copy the four named derivatives into `src/rendering/assets/reef-fresh/corals/`. Standard and Medium share those files. Max reads the original synced float geometry and PNGs. The four colonies add 2,627,480 B at Standard and 116,306,528 B at Max.
