# Coral modeling plan for the reference reef

<!-- AGENT_DOC_METADATA
Category: Architecture / Art plan
Status: Active
Authority: Operational
Backlog: AQ-70.11
Owner: @root
Updated: 2026-12-02
Upstream: docs/more-realistic-reef-guide.png, docs/photorealism-rubric.md, docs/asset-contract.md
Downstream: src/rendering/modeling, src/rendering/assets/corals/custom-colonies, src/rendering/scene/reef-assembly.ts
-->

> [!NOTE]
> **Agent Context & Authority**
>
> Active Blender work plan for AQ-70.11. The user-managed Gemini modeler owns one colony at a time. Root reviews the exported result in the aquarium. Backlog controls acceptance.

## Modeling checkpoint, December 2

The December Blender passes cover the torch, two Acropora crests, two Montipora shelves, and twelve foreground, branching and soft forms. The new Ricordea occupies five mounts. At the default camera distance, the broad illuminated rock faces and exposed lower edges of several colonies are the main remaining differences from the reference. Review seating, adjacent rock profiles and shadows at that scale before adding finer tissue detail. Whole-reef performance remains open. [Latest twelve colonies](asset-evidence/aq70-11/foreground-and-soft-corals-20261202/README.md) · [Torch and crests](asset-evidence/aq70-11/torch-and-crests-20261202/README.md) · [Montipora shelves](asset-evidence/aq70-11/montipora-shelves-20261202/README.md)

## Start with the left torch

In the goal image, the eye can follow individual green tentacles at the outside of the lower-left colony. Farther in, the tentacles overlap into a broad crown and hide most of its attachment. In the November tank close-up, the green heads separate into tidy bunches above dark cups with exposed branching supports. The saved Blender recipe distributes 33 tentacles on each of five heads. That gives us a specific first edit and an existing export for comparison. [Goal image](more-realistic-reef-guide.png) · [Earlier tank close-up](asset-evidence/aq70-11/torch-seating-20261121/after-macro.png) · [Torch recipe](../src/rendering/modeling/build_reef_euphyllia_flowing_torch.py)

1. **Capture the starting point.** At the start of the modeling session, capture the default homepage at 1440 × 900 and a crop of the left torch. The November capture predates the December lighting pass. Record the current commit, loaded asset hash, camera, fixture, pause time and quality. Use the default two-island composition. The development NSA layout has different mounts.
2. **Open the existing source.** Use a separate Blender session or a working copy of the [packed flowing torch](../src/rendering/assets/splat-fish/blend/reef-euphyllia-flowing-torch.blend). Confirm the active mount is the left island’s `socket_lps_mid_01`. Preserve its base origin, orientation and contact footprint for the first trial. Render the current front and three-quarter views in neutral clay. Check which cups belong to the torch and which silhouettes come from neighboring colonies.
3. **Shape the crown in clay.** Sketch one broad sweep over the ledge. Give the leading head longer outward arcs, tuck a smaller head behind it and stagger the others in height and depth. Vary the number, taper, bend and droop of tentacles by head. Cluster them near the mouths, keep gaps along the outer edge, and let fleshy tissue overlap the calyx lips. Preserve glimpses of fluted skeleton at the sides. Compare the silhouette at its actual homepage size before spending time on texture.
4. **Finish the tissue and prove the result.** Keep the skeleton matte and rigid. Bake subtle lengthwise tissue detail, vary roughness from shaft to tip, and confine pale green fluorescence to selected ends. Pin the soft bases. Under the current tank light, the crown should show darker spaces between heads, several individually readable rim tentacles, and a continuous attachment to the rock. Compare normal flow, Pause and reduced motion. Record a matched before/after pair and Root’s decision before carrying the approach into the next family.

## Subsequent Blender sessions

Each row is a reviewable session or small batch. Use the front tank panel of the [goal image](more-realistic-reef-guide.png) to judge relative size and overlap. Use the project’s [reference set](photorealism-reference.md) for close anatomy. Review the full tank after each batch so small details do not crowd the swim lane.

| Order and location | Start from | Change to judge in the aquarium |
|---|---|---|
| 2. Left peak and right shoulder | `reef-acropora-antler`, then `reef-acropora-corymbose` or `reef-acropora-tabular-plate` | Grow thick shared limbs into unequal, tapered forks. Leave irregular windows between branches. Sculpt a few side corallites that break the outline and bake the finer cups. In silhouette the left colony should fan upward and outward, while the shorter pink right colony spreads laterally. Localize the pale color to growing ends. |
| 3. Shelf under the left crest | `reef-montipora-whorled-plate`, then `reef-montipora-tier-shelf` | Form thin overlapping plates from an off-center attachment. Vary the scalloped lip, thickness and curl. Give the underside a distinct matte surface. From the front, two or more shelf edges should separate against shaded gaps and extend from visible rock. |
| 4. Fleshy foreground colonies | `reef-acanthastrea-lordhowensis`, `reef-brain-fleshy-lobophyllia`, then `reef-brain-meandroid-diploria` | Build the orange Acan from unequal inflated heads with recessed mouths and radial folds. Give the green Lobophyllia broader folds and the Diploria continuous winding ridges. Let tissue meet neighboring heads and wrap down the base. In clay, the three colonies should be distinguishable by their surface relief. |
| 5. Arch and ledge cover | `reef-zoanthid-colonial-mat` and `reef-zoanthid-palythoa-cluster` | Wrap a thin mat around the support. Group discs of different sizes, tilts and opening stages, with short fringes and a ragged growing edge. Keep a few legible orange/green oral discs in each group. Check the opening under the arch from the front. |
| 6. Right foreground and remaining soft forms | `reef-goniopora-flowerpot-lps`, `reef-euphyllia-anchor-hammer`, then the mounted bubble-tip anemone | Give Goniopora a canopy of extended flower heads on varied stalks and the hammer broad anchor-shaped tips. Seat the anemone column in its crevice and retain the clownfish’s access to its crown. Compare the three silhouettes in monochrome before grading peach, green and pink tissue. |
| 7. Fill demonstrated gaps | Ricordea if a close-up still lacks a mushroom form | The assembly currently lists Ricordea as a rock-shader patch. For a visible focal colony, author a low, irregular fleshy disc with a central mouth and uneven fields of small vesicles. The blue Tridacna at lower right in the guide is a clam. A dedicated shell and mantle would be a separate animal-model decision. |

## What already exists

At the planning checkpoint (`0b51e44`, December 1), the working-tree custom registry listed 27 colonies. The five entries below matched their recorded SHA-256 values for the packed source, generator, raw override and packaged GLB. The registry also contains local candidate files. Resolve assets by exact ID, never by a nearby duplicate filename. [Colony manifest](../src/rendering/assets/corals/custom-colonies/manifest.json) · [Default mounts and companion placements](../src/rendering/scene/reef-assembly.ts)

| Verified asset ID | Exported triangles | Packaged bytes |
|---|---:|---:|
| reef-euphyllia-flowing-torch | 27,870 | 1,462,704 |
| reef-acropora-antler | 28,099 | 2,069,268 |
| reef-montipora-whorled-plate | 21,950 | 1,744,376 |
| reef-acanthastrea-lordhowensis | 20,480 | 1,503,816 |
| reef-zoanthid-colonial-mat | 28,452 | 1,851,136 |

## Export and review one colony

- **Compare like for like.** Keep camera, light, exposure, mount and scale fixed for the first candidate. Save front and three-quarter clay views, a neutral textured view, and matched tank overview and macro captures. If it works in Blender but fails in the aquarium, inspect the loaded GLB, neighboring scatter, material override and seating before resculpting. Assess the coral criteria in the [visual rubric](photorealism-rubric.md).
- **Keep the editable source.** Sync the generator with the accepted sculpt or preserve manual steps and their editable source so regeneration cannot silently replace the result. Pack images into an uncompressed `src/rendering/assets/splat-fish/blend/<id>.blend`, export `src/rendering/assets/splat-fish/overrides/<id>.glb`, then run `node scripts/sync-blender-override.mjs --coral <id> --learn-guide`. The coral installer writes the packaged GLB, inspection JSON and manifest under `src/rendering/assets/corals/custom-colonies/`. Use an isolated checkout for a candidate with an existing live ID. [Coral installer](../scripts/sync-coral-override.mjs)
- **Check the actual export.** Use meters, Y-up and identity root. Export one mesh with a rigid primitive or a soft crown and rigid base. Preserve raw `COLOR_0` channels for flex, tip fluorescence, phase and contact AO. Verify the base stays fixed, fluorescence responds to actinic light, and roughness and normal maps survive export. Use original artwork or individually verified permitted assets with provenance. Record triangle count, bytes, texture sizes and the frame cost in the mounted view against the existing [budgets](photorealism-budgets.md) and [asset contract](asset-contract.md).
- **Check the mount in use.** Compare the changed footprint against the actual rock from the front and side. Run the coral installer, asset, coral material, reef assembly and mesh navigation tests. Check cave opening, host access, fish passage and service picking where the silhouette moved. Review the settled 1440 × 900 frame for obvious repeats and rock contact. The current laptop-only instruction limits new captures. AQ-70.11’s older two-viewport criterion remains open for reconciliation.
- **Leave a restart point.** Record the asset ID and hashes, source/socket, capture paths, review findings and next colony in AQ-70.11. Keep each Blender edit in a scoped Git commit with its native, override, generator or recipe, textures, all generated outputs and review evidence. Promote the reviewed candidate after Root’s art decision. If it misses the visual target, preserve the trial and record the specific silhouette or tissue change needed next.
