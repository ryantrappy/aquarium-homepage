# Custom coral colonies

<!-- AGENT_DOC_METADATA
Category: Evidence / Asset Provenance
Status: Active
Authority: Evidentiary
Backlog: AQ-70.11
Owner: @root
Updated: 2026-12-02
Upstream: docs/asset-contract.md, docs/modular-coral-and-live-rock-spec.md
Downstream: manifest.json, src/rendering/scene/reef-assembly.ts
-->

`reef-acropora-antler` is original project geometry and procedural tissue maps.
It uses no imported visual assets ($0). It is an Acropora-like morphology pilot,
not an exact taxonomic or measured specimen claim. Its0.218m canonical height
is a chosen comparison scale matching the previous colony's framing.

The main left crest uses this colony in both layouts. The supplied canonical
coral models and fixed ten-entry manifest remain unchanged. The separate registry
pins the native Blender source, generator, raw export and installed GLB hashes.
Its inspection validates actual POSITION/COLOR_0 buffers, bounds and rigid role.

The current native file retains a 354,981-triangle high-resolution source with
1,549 modeled radial cups. The 26,572-triangle export has 62 growth tips and
155 radial cup silhouettes. The native source packs three 512 px tissue, normal
and roughness maps.
Contact AO is baked separately, sampled into raw mask A with a0.18floor, and its
PNG is retained beside the source. Raw R=0 is rigid, G marks growth tips/polyp
rims, B is the nearest-tip phase, and A is contact AO. Masks never become display
RGB or opacity. The GLB has one opaque non-emissive PBR material and three maps.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_acropora_antler.py
node scripts/sync-blender-override.mjs --coral reef-acropora-antler --learn-guide
```

Save packed native in `splat-fish/blend/reef-acropora-antler.blend`, export raw
`splat-fish/overrides/reef-acropora-antler.glb`, sync/install, verify actual scene
use, and commit native/export/package/reports/generator together. The installer
is for original colonies only; imported assets need their own exact-license
and derivative-provenance workflow. Coral mode dispatches before fish side effects
and rejects mixed flags. Fish discovery skips the reserved `reef-` namespace.

The explicit `baked-pbr` material mode preserves normal and roughness maps,
applies contact AO to indirect light, uses real fixture shadows and G-masked
fluorescence, and defaults to no added subsurface emission. Legacy procedural
normal/contrast/roughness replacements stay disabled for this mode. The primary
mount's legacy scatter palette is separate so the new mode does not leak into
other coral templates. Pause/depth displacement and conservative bounds retain
the existing raw-mask contract.

This is one reviewed morphology/PBR step. All-archetype realism, two variants per
archetype, whole-colony support and animated fish clearance, physical scene scale
and controlled runtime budgets remain separate open requirements.

## Bushy branching colony

`reef-acropora-corymbose` is a second original branching morphology used at the
right island's crest05. It has112growth tips,109runtime cups and2170high-source
cups. Its435218-triangle hidden source bakes to a25725-triangle runtime mesh and
three packed512px PBR maps. The installed package is2,284,116bytes. Native,
raw export, generator and registry use the same reserved paths/contract as above:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_acropora_corymbose.py
node scripts/sync-blender-override.mjs --coral reef-acropora-corymbose --learn-guide
```

The generator uses narrow UV padding, explicit EXTEND bake margins and safe
initial tissue/normal/roughness/AO texels with `use_clear=False`; subpixel UV
faces therefore do not sample black gutters. A read-only final audit finds zero
zero-area UV triangles and zero black nearest-texel triangle-centroid albedo
samples, without claiming exhaustive GPU filtering coverage. The neutral tissue
is muted green/tan; the mounted palette explicitly grades it toward warm rose.
This palette does not add blanket emission. Legacy scatter remains separately
graded. A single-island phone view uses the left colony, so final phone captures
prove compatibility, not visual review of the new right colony there. Dedicated
runtime macros for this colony at both sizes and full rubric acceptance remain
open. Root's bounded pre-promotion art gate is recorded in
`docs/asset-evidence/aq70-11/corymbose-20261113/trial/approval.json`.

## Flowing torch tissue and skeleton

`reef-euphyllia-flowing-torch` mounts at the left island’s `socket_lps_mid_01`.
Its five heads carry 38, 41, 30, 26 and 19 tentacles. The low outer tentacles
drape across neighboring calyces. Eight tissue color strips give each head
a mix of olive and amber shafts with pale growing ends. Six packed images supply
three 512 px tissue maps and three 256 px skeleton maps. The installed export
is 1,446,588 bytes, 28,376 triangles and 0.166 m high at authoring scale.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_euphyllia_flowing_torch.py
node scripts/sync-blender-override.mjs --coral reef-euphyllia-flowing-torch --learn-guide
```

The installer now also accepts one static canonical mesh with two explicitly
identified primitive/material roles: one coral-soft crown and one coral-rigid
skeleton. Each has independent finite POSITION/NORMAL/UV/COLOR_0 buffers and
measured bounds. Soft R has pinned zero bases and positive arc flexibility;
rigid R remains zero. IDs are unique valid identifiers, not a species whitelist.
Unknown roles, duplicate IDs, missing metadata, invalid masks, transforms,
opacity and emission fail before output writes. Single rigid packages retain
their previous bytes. GLTFLoader retains role declarations on materials; binding
copies them onto generated meshes and honors those explicit roles before name
heuristics. Actual-loader assembly tests verify physical tissue and rigid shape.

Tissue retains transmission0.12/IOR1.36/coat0.12 and authored maps. The skeleton
has its own opaque mineral palette with zero fluorescence. Baked mode uses raw G
for restrained fluorescence; raw A is analytic contact shading, never opacity.
A native diagnostic found nine nonfinite opaque HDR pixels contaminating coarse
transmission mips. Baked tissue keeps stock bicubic refraction whenever finite;
only invalid samples fall back to the nearest finite lower mip. Transmission is
not disabled and unrelated materials keep their previous shading. An attempted
global output guard was rejected and removed. This is robust sampling, not a
claim that all underlying legacy HDR singularities or rendering budgets are fixed.

Root reviewed neutral and native views before default promotion. The taller reef
uses undistorted colonies seated at root-space socket poses; this torch removes
its old outward stand-off offsets and preserves its authored skeleton transform.
Full tissue/rubric accuracy, all-archetype variants, comprehensive contact/support,
self-intersection, metric scale and animated fish clearance remain open.

## Anchor hammer colony (`reef-euphyllia-anchor-hammer`)

`reef-euphyllia-anchor-hammer` is an original five-head *Euphyllia*-like hammer
colony with 145 curved tentacles ending in bilobed T-shaped / crescent anchor
tips and fluted phaceloid skeletal calyces. It mounts at `socket_lps_mid_03` on
the left island (`25,796` triangles, `1,518,216` bytes), preserving the supplied
canonical `coral-euphyllia-hammer` GLB. Native packed `.blend` holds six packed
images (three 512px tissue maps and three 256px skeleton maps), explicit
`coral-soft` / `coral-rigid` primitive roles, `transmission=0.12`, `ior=1.36`,
`coat=0.12`, raw R flex on soft tissue only, and raw G crescent-tip fluorescence.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_euphyllia_anchor_hammer.py
node scripts/sync-blender-override.mjs --coral reef-euphyllia-anchor-hammer --learn-guide
```

## Whorled Montipora plate (`reef-montipora-whorled-plate`)

`reef-montipora-whorled-plate` is an original three-tier scrolling *Montipora
capricornis*-like plate colony with off-center terracotta whorls, narrow growing
margins and 820 high-source verrucose corallites. It mounts at `socket_plate_ledge_01`
on the left island (`21,950` triangles, `1,716,116` bytes), baked from a
477,028-triangle high-poly source into three 512px PBR maps (`tissue`, `normal`,
`roughness`) plus `contact-ao` PNG sampled into raw mask `A` (floored 0.18).
Raw `R=0` (rigid), `G` marks growing margins and polyp rims, and `B` stores
continuous whorl phase.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_montipora_whorled_plate.py
node scripts/sync-blender-override.mjs --coral reef-montipora-whorled-plate --learn-guide
```

## Meandroid brain coral (`reef-brain-meandroid-diploria`)

`reef-brain-meandroid-diploria` is an original *Diploria*-like hemispherical
meandroid labyrinth dome with forked, winding valleys, double-crested
ambulacral colline walls, and transverse septal costae. It mounts at
`socket_brain_apron_01` on the left island (`24,000` triangles, `2,354,480` bytes),
baked from a 122,880-triangle high-poly source into three 512px PBR maps plus
`contact-ao` PNG sampled into raw mask `A`. Raw `R=0` (rigid) and `G` masks
only the recessed valley floors for actinic fluorescence (zero blanket emission).

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_brain_meandroid_diploria.py
node scripts/sync-blender-override.mjs --coral reef-brain-meandroid-diploria --learn-guide
```

## Colonial zoanthid mat (`reef-zoanthid-colonial-mat`)

`reef-zoanthid-colonial-mat` is an original 26-polyp size-varied colonial
zoanthid mat (`572` recurved marginal tentacles, patterned sunburst oral discs,
and a rigid stoloniferous coenenchyme base) mounted at `socket_soft_mat_01` on
the left island (`28,452` triangles, `1,848,600` bytes). Native packed `.blend`
holds six packed images (three 512px polyp crown maps and three 256px base
maps) with explicit `coral-soft` / `coral-rigid` primitive roles, raw `R` flex
pinned to `0` on the base mat and oral attachment center, and raw `G` marking
radiating oral-disc sunburst rings and tentacle tips.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_zoanthid_colonial_mat.py
node scripts/sync-blender-override.mjs --coral reef-zoanthid-colonial-mat --learn-guide
```

## `reef-acropora-tabular-plate`

- **Archetype / Socket**: `branching-sps` (`socket_sps_crest_04` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_acropora_tabular_plate.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-acropora-tabular-plate.blend`
- **Synced package**: `reef-acropora-tabular-plate.glb` (`25,223` triangles, `2,444,660` bytes, `dimensionsM: [0.2025, 0.1135, 0.1478]`)
- **Primitives**: `reef_acropora_tabular_plate` (`coral-rigid`)
- **Morphology**: A lobed horizontal lattice rests on a short branching base. The asymmetric crown has 130 upturned tips, with the tallest clusters on the leading side.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_acropora_tabular_plate.py
node scripts/sync-blender-override.mjs --coral reef-acropora-tabular-plate --learn-guide
```

## `reef-montipora-tier-shelf`

- **Archetype / Socket**: `plating-sps` Variant #2 (`socket_plate_ledge_04` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_montipora_tier_shelf.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-montipora-tier-shelf.blend`
- **Synced package**: `reef-montipora-tier-shelf.glb` (`21,325` triangles, `1,647,600` bytes, `dimensionsM: [0.2050, 0.0594, 0.1730]`)
- **Primitives**: `reef_montipora_tier_shelf` (`coral-rigid`)
- **Morphology**: Four offset dusty-plum fans with shallow flutes, narrow growth margins, pale undersides and a short shared attachment.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_montipora_tier_shelf.py
node scripts/sync-blender-override.mjs --coral reef-montipora-tier-shelf --learn-guide
```

## `reef-brain-fleshy-lobophyllia`

- **Archetype / Socket**: `mounded-lps` Variant #2 (`socket_brain_apron_04` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_brain_fleshy_lobophyllia.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-brain-fleshy-lobophyllia.blend`
- **Synced package**: `reef-brain-fleshy-lobophyllia.glb` (`24,000` triangles, `1,781,396` bytes, `dimensionsM: [0.19271060824394226, 0.07797713876698253, 0.17188942432403564]`)
- **Primitives**: `reef_brain_fleshy_lobophyllia` (`coral-rigid`)
- **Morphology**: Wide, elongated oral valleys run between inflated lobes. Transverse folds cross the shared walls.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_brain_fleshy_lobophyllia.py
node scripts/sync-blender-override.mjs --coral reef-brain-fleshy-lobophyllia --learn-guide
```

## `reef-zoanthid-palythoa-cluster`

- **Archetype / Socket**: `zoanthid-mat` Variant #2 (`socket_soft_mat_02` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_zoanthid_palythoa_cluster.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-zoanthid-palythoa-cluster.blend`
- **Synced package**: `reef-zoanthid-palythoa-cluster.glb` (`27,812` triangles, `1,751,636` bytes, `dimensionsM: [0.17260712385177612, 0.04785279929637909, 0.1537092700600624]`)
- **Primitives**: `zoanthid_palythoa_polyp_crowns` (`coral-soft`) + `zoanthid_palythoa_mat_base` (`coral-rigid`)
- **Morphology**: Cupped teal oral discs have a short fringe and cluster at different stages of opening.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_zoanthid_palythoa_cluster.py
node scripts/sync-blender-override.mjs --coral reef-zoanthid-palythoa-cluster --learn-guide
```


## `reef-anemone-rose-bta`

- **Archetype / Socket**: `host-anemone` Variant #1 (`socket_anemone_crevice_01` on Left Island)
- **Builder script**: `src/rendering/modeling/build_reef_anemone_rose_bta.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-anemone-rose-bta.blend`
- **Synced package**: `reef-anemone-rose-bta.glb` (`26,192` triangles, `1,671,892` bytes, `dimensionsM: [0.2865902781486511, 0.1475630570203066, 0.2725091725587845]`)
- **Primitives**: `anemone_tentacle_crown` (`coral-soft`) + `anemone_column_disc` (`coral-rigid`)
- **Morphology**: A rose crown mixes tapered shafts with swollen tips. A directional sweep opens gaps along its outer edge.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_anemone_rose_bta.py
node scripts/sync-blender-override.mjs --coral reef-anemone-rose-bta --learn-guide
```

## `reef-anemone-sunburst-bta`

- **Archetype / Socket**: `host-anemone` / `tentaculate-lps` Variant #2 (`socket_lps_mid_05` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_anemone_sunburst_bta.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-anemone-sunburst-bta.blend`
- **Synced package**: `reef-anemone-sunburst-bta.glb` (`27,120` triangles, `1,738,864` bytes, `dimensionsM: [0.20726032555103302, 0.12504835613071918, 0.22933189570903778]`)
- **Primitives**: `anemone_tentacle_crown` (`coral-soft`) + `anemone_column_disc` (`coral-rigid`)
- **Morphology**: Peach and amber tentacles sweep over a lower crown. Tip inflation varies from one tentacle to the next.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_anemone_sunburst_bta.py
node scripts/sync-blender-override.mjs --coral reef-anemone-sunburst-bta --learn-guide
```


## `reef-euphyllia-gold-torch`

- **Archetype / Socket**: `tentaculate-lps` (`socket_lps_mid_02` on Left Island)
- **Builder script**: `src/rendering/modeling/build_reef_euphyllia_gold_torch.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-euphyllia-gold-torch.blend`
- **Synced package**: `reef-euphyllia-gold-torch.glb` (`25,604` triangles, `1,610,836` bytes, `dimensionsM: [0.1751, 0.1422, 0.1674]`)
- **Primitives**: `gold_torch_crown` (`coral-soft`) + `gold_torch_skeleton` (`coral-rigid`)
- **Morphology**: Six phaceloid skeletal heads with `132` flowing Dragon-Soul / 24K Gold Torch (*Euphyllia glabrescens*) tentacles, royal-violet bases, gold-streaked shafts, and cream-lime bulbous acrosphere tips.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_euphyllia_gold_torch.py
node scripts/sync-blender-override.mjs --coral reef-euphyllia-gold-torch --learn-guide
```

## `reef-euphyllia-branching-frogspawn`

- **Archetype / Socket**: `tentaculate-lps` (`socket_lps_mid_04` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_euphyllia_branching_frogspawn.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-euphyllia-branching-frogspawn.blend`
- **Synced package**: `reef-euphyllia-branching-frogspawn.glb` (`24,822` triangles, `1,672,372` bytes, `dimensionsM: [0.1900, 0.1207, 0.1560]`)
- **Primitives**: `frogspawn_crown` (`coral-soft`) + `frogspawn_skeleton` (`coral-rigid`)
- **Morphology**: Five forked phaceloid limestone stalks supporting `85` fleshy *Euphyllia paradivisa* tentacles studded with `255` beaded translucent lavender/chartreuse lateral grape-egg vesicles.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_euphyllia_branching_frogspawn.py
node scripts/sync-blender-override.mjs --coral reef-euphyllia-branching-frogspawn --learn-guide
```

## `reef-acropora-staghorn-thicket`

- **Archetype / Socket**: `branching-sps` (`socket_sps_crest_03` on Left Island)
- **Builder script**: `src/rendering/modeling/build_reef_acropora_staghorn_thicket.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-acropora-staghorn-thicket.blend`
- **Synced package**: `reef-acropora-staghorn-thicket.glb` (`19,648` triangles, `1,841,052` bytes, `dimensionsM: [0.1660, 0.1663, 0.1701]`)
- **Primitives**: `reef_acropora_staghorn_thicket` (`coral-rigid`)
- **Morphology**: Dichotomous deer-antler *Acropora cervicornis* thicket (`22` branches) lined with `368` sculpted 3D tubular radial corallites and pale emerald-ivory axial growth tips.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_acropora_staghorn_thicket.py
node scripts/sync-blender-override.mjs --coral reef-acropora-staghorn-thicket --learn-guide
```

## `reef-acanthastrea-lordhowensis`

- **Archetype / Socket**: `mounded-lps` (`socket_brain_apron_02` on Left Island)
- **Builder script**: `src/rendering/modeling/build_reef_acanthastrea_lordhowensis.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-acanthastrea-lordhowensis.blend`
- **Synced package**: `reef-acanthastrea-lordhowensis.glb` (`20,480` triangles, `1,557,736` bytes, `dimensionsM: [0.21231446415185928, 0.07562682032585144, 0.1922103837132454]`)
- **Primitives**: `reef_acanthastrea_lordhowensis` (`coral-rigid`)
- **Morphology**: Nineteen unequal, inflated heads with recessed mouths and pale radial folds. The older heads meet along compressed seams.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --threads 4 --python src/rendering/modeling/build_reef_acanthastrea_lordhowensis.py
node scripts/sync-blender-override.mjs --coral reef-acanthastrea-lordhowensis --learn-guide
```

## Final 6-Colony Batch Completing All `23/23` Primary Sockets (`AQ-70.11`)

### `reef-acropora-violet-millepora`

- **Archetype / Socket**: `branching-sps` (`socket_sps_crest_02` on Left Island)
- **Builder script**: `src/rendering/modeling/build_reef_acropora_violet_millepora.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-acropora-violet-millepora.blend`
- **Synced package**: `reef-acropora-violet-millepora.glb` (`25,096` triangles, `2,272,348` bytes, `dimensionsM: [0.1870, 0.1459, 0.1379]`)
- **Primitives**: `reef_acropora_violet_millepora` (`coral-rigid`)
- **Morphology**: Dense bushy corymbose cushion *Acropora millepora* with `456` sculpted nariform radial corallite cups and pale lilac axial growth tips.

### `reef-stylophora-magenta-club`

- **Archetype / Socket**: `branching-sps` (`socket_sps_crest_06` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_stylophora_magenta_club.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-stylophora-magenta-club.blend`
- **Synced package**: `reef-stylophora-magenta-club.glb` (`16,184` triangles, `1,764,308` bytes, `dimensionsM: [0.1660, 0.1760, 0.1542]`)
- **Primitives**: `reef_stylophora_magenta_club` (`coral-rigid`)
- **Morphology**: *Stylophora pistillata* Milka/Rose-Magenta Club SPS with dichotomous blunt club fingers, honeycomb polyp dimple maps, `219` rounded side verrucae, and blush-pink tips.

### `reef-montipora-undata-cap`

- **Archetype / Socket**: `plating-sps` (`socket_plate_ledge_02` on Left Island)
- **Builder script**: `src/rendering/modeling/build_reef_montipora_undata_cap.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-montipora-undata-cap.blend`
- **Synced package**: `reef-montipora-undata-cap.glb` (`15,120` triangles, `1,555,064` bytes, `dimensionsM: [0.1948, 0.0773, 0.1815]`)
- **Primitives**: `reef_montipora_undata_cap` (`coral-rigid`)
- **Morphology**: Scrolling three-whorl cabbage chalice *Montipora undata / capricornis* with ruffled growth lips, `190` raised 3D verrucose tubercles, and chalky calcareous undersides.

### `reef-montipora-sunset-shelf`

- **Archetype / Socket**: `plating-sps` (`socket_plate_ledge_03` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_montipora_sunset_shelf.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-montipora-sunset-shelf.blend`
- **Synced package**: `reef-montipora-sunset-shelf.glb` (`14,236` triangles, `1,462,592` bytes, `dimensionsM: [0.2100, 0.0614, 0.2087]`)
- **Primitives**: `reef_montipora_sunset_shelf` (`coral-rigid`)
- **Morphology**: Sunset *Montipora* asymmetrical triple bracket shelf cantilevered forward with scalloped lobes, `175` polyp verrucae, flame-orange coenosteum, and vivid neon-mint polyp highlights.

### `reef-goniopora-flowerpot-lps`

- **Archetype / Socket**: `tentaculate-lps` (`socket_lps_mid_06` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_goniopora_flowerpot_lps.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-goniopora-flowerpot-lps.blend`
- **Synced package**: `reef-goniopora-flowerpot-lps.glb` (`27,728` triangles, `1,849,368` bytes, `dimensionsM: [0.1597742736339569, 0.0773661658167839, 0.15600000321865082]`)
- **Primitives**: `goniopora_polyp_crown` (`coral-soft`) + `goniopora_skeleton_dome` (`coral-rigid`)
- **Morphology**: Extended polyps reach different heights. Each open crown carries 24 rounded fingers around its oral disc.

### `reef-favia-war-coral`

- **Archetype / Socket**: `mounded-lps` (`socket_brain_apron_03` on Right Island)
- **Builder script**: `src/rendering/modeling/build_reef_favia_war_coral.py`
- **Source `.blend`**: `src/rendering/assets/splat-fish/blend/reef-favia-war-coral.blend`
- **Synced package**: `reef-favia-war-coral.glb` (`20,480` triangles, `1,500,424` bytes, `dimensionsM: [0.1820, 0.0621, 0.1668]`)
- **Primitives**: `reef_favia_war_coral` (`coral-rigid`)
- **Morphology**: Compact Dragon-Soul *Favites pentagona* War Coral dome (`20,480`-tri equidistant azimuthal mesh with `38` angular polygonal calyces, toothed crimson walls, and neon-emerald oral eyes) clearing the adjacent Right Island moray cave mouth.


## Ricordea mushroom colony (`reef-ricordea-florida`)

Four irregular vesicle-covered discs share a small attachment footprint. The default layout uses the colony on both island faces and as a companion at the right `socket_brain_apron_04`. The runtime mesh contains 28,416 triangles. [Packed Blender source](../../splat-fish/blend/reef-ricordea-florida.blend) · [Builder](../../../modeling/build_reef_ricordea_florida.py) · [Aquarium and studio comparison](../../../../../docs/asset-evidence/aq70-11/foreground-and-soft-corals-20261202/README.md)
