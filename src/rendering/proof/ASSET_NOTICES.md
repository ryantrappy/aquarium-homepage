# Licensed rendering-study assets

<!-- AGENT_DOC_METADATA
Category: Evidence / Asset Attribution
Status: Active
Authority: Evidentiary
Backlog: AQ-12, AQ-40, AQ-70.10, AQ-70.11, AQ-70.12, AQ-94, AQ-151, AQ-152, AQ-168, AQ-189
Owner: @root
Updated: 2026-12-27
Upstream: docs/requirements.md, src/rendering/proof/asset-manifest.json
Downstream: Rendering study assets and candidate attribution
-->

> [!NOTE]
> Asset credit and provenance record. This does not approve final visual art or animation.

These notices cover the original three separately verified source models used
by the controlled engine study and current main technical baseline. Separate
AQ40 material-proof specimens have their own [review notices](pipeline-assets/ASSET_NOTICES.md);
they passed bounded technical browser QA, remain study-only, and are not main-aquarium art.
Neither set clears rights for the older, ignored LasquetiSpice/Microsoft/PixCap
investigation or implies creator endorsement.

The original three engine-study sources were obtained through Sketchfab's official signed-in download
flow. The listings and source API license records specify
[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
Retain creator credit, source and license links, and the modification notices
below with redistributed derivatives. The models remain technical-study assets,
not accepted final biological artwork.

## Clownfish

- Creator: **zixisun02**.
- Source: [Clownfish](https://sketchfab.com/3d-models/47ba2679d91a4f14b3fc0bf8e3805af5).
- Source GLB SHA-256: `fe29d2a82a62bd5a92d2669332c7a157810d063972a5124f7ccada6d998af547`.
- Checked-in study derivative: `candidate-real-clown.glb`; output hash, byte size,
  topology and validator record are in `asset-manifest.json`.
- Changes: normalized orientation/scale; added an approximate axial/pectoral
  skeleton, weights and swim clip; assigned provisional translucency to selected
  outer fin faces. Original texture pixels retained. See `rig-candidate.py`.
- Reproduction: Blender 5.0.1 and the exact pinned recipe in
  `asset-manifest.json`, using `rig-candidate.py` from revision `6545f60`.
  Verify the external source hash above first. The current experimental script
  is not the byte-reproducing baseline recipe.
- Limits: baked shading, absent exported tangents, coarse fin attachments and
  angular translucent inner triangles; no independent mouth/eye/gill animation.

### Historical clownfish and sailfin studies

Both renderers use the original AQ-168 models described below. These two
ernielo18 downloads and the prepared testing copies remain offline study
material only. They are outside the project's asset whitelist. The separate
CC BY 4.0 rig donor above has a different author and license.

| Study by ernielo18 | License | Download SHA-256 | Prepared study SHA-256 |
| --- | --- | --- | --- |
| [Clownfish](https://sketchfab.com/3d-models/clownfish-fd393e0b695842629bc8e861d6499c09) | [CC BY-NC 4.0](https://api.sketchfab.com/v3/models/fd393e0b695842629bc8e861d6499c09) | `54c99b0dc39a72baecbd7d58afcb33582f1549edc599094a0d71df146355b110` | `f7d29b7bdbfa751f59b8607bbc4b42ef340e0efbc586264f4644e0b44046d4db` |
| [Zebrasoma desjardinii](https://sketchfab.com/3d-models/zebrasoma-desjardinii-61ead32801064cf583711dbfcf88af88) | [CC BY-NC 4.0](https://api.sketchfab.com/v3/models/61ead32801064cf583711dbfcf88af88) | `2366ba739ef50a18c21021794d6ee5e86483ce65e818b723d9f690a0ac97790a` | `781b2f5751cd365f06921a8e0073e768562eeb825882a27d5d6cd1a1b9bddf92` |

## Oxidane - Yellow Tang

- Creator: **JayNmeGaming / JayNme**.
- Source: [Oxidane - Yellow Tang](https://sketchfab.com/3d-models/5750f70ac6734728b0eb3ed81de9bb2d).
- Source GLB SHA-256: `25723490457b49858bc167208229570bff793bced8f2ecfc94c4f9d5084a2720`.
- Checked-in study derivative: `candidate-real-tang.glb`; output hash, byte size,
  topology and validator record are in `asset-manifest.json`.
- Changes: normalized orientation/scale; smoothed body geometry; added an
  approximate axial/pectoral skeleton and swim clip, paired translucent pectoral
  membranes/rays and a static operculum outline. These additions are project
  experiments, not original creator geometry. Original texture pixels retained.
  See `rig-candidate.py`.
- Reproduction: Blender 5.0.1 and the exact pinned recipe in
  `asset-manifest.json`, using `rig-candidate.py` from revision `6545f60`.
  Verify the external source hash above first. The current experimental script
  is not the byte-reproducing baseline recipe.
- Limits: source baked shading, approximate fan shape/weights, no independent
  mouth/eye/gill articulation or validated species-specific locomotion.

## Underwater Coral Reef Photogrametry 3D Scan

- Creator: **VIVID REALITY (@vividrealitysolutions)**.
- Source: [Underwater Coral Reef Photogrametry 3D Scan](https://sketchfab.com/3d-models/ef94bf857d2a4af5b3691d19d57baaaa).
- [Exact source metadata](https://api.sketchfab.com/v3/models/ef94bf857d2a4af5b3691d19d57baaaa)
  identifies CC BY 4.0 and the creator above.
- Source GLB SHA-256: `91a6fd7f086b00b6e816ac46a4d702711bc7b430fffbb7ae53679bd72f48031f`.
- Creator describes reconstruction from 99 GoPro Hero 4 underwater photographs,
  Photoshop color correction, and AI denoising/sharpening/enhancement. This is the
  creator's source description, not a new processing step by this project.
- Changes: join source index/material chunks, weld coincident positions while
  preserving loop UVs, simplify geometry, normalize orientation/scale, and
  mechanically downsample the original atlases. No texture repainting. Tangent
  export is disabled because the materials use no normal textures. The tracked
  study derivative is `candidate-reef.glb`; source/output hashes, byte sizes,
  Blender version, geometric counts, atlas dimensions, sampled-error method,
  repair finding and validator results are recorded in `asset-manifest.json` and
  `validation-report.json`. Rebuild with `prepare-reef.py` and the exact source
  file matching the SHA-256 above.
- Limits: scan edges/open underside, baked underwater lighting and color,
  simplification/texture LOD loss. It is one scan patch for controlled engine
  tests, not the completed aquarium habitat or proof of close-up detail.

The large original models remain outside the repository; the compact CC BY 4.0
study derivatives are regular checked-in files so a clean checkout can load all
three engine fixtures without `/tmp` symlinks. Keep creator credit, source and
license links with redistributed derivatives. Revalidate and update the
manifest/report when exporting a new revision.

## Nine procedural fish candidates: retained Clownfish donor (AQ-12 / AQ-70.10)

The nine files listed in [the exact provenance inventory](../../../docs/asset-evidence/aq12/splat-candidate-provenance.json)
are preserved candidates under `src/rendering/assets/splat-fish/`, not approved production art.
Each contains material retained from **Clownfish by zixisun02**,
[source](https://sketchfab.com/3d-models/47ba2679d91a4f14b3fc0bf8e3805af5),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Keep this credit, source/license links and modification record with every redistributed derivative.
No creator endorsement is implied.

The generator replaces geometry, normals, UVs, skin weights, indices and the atlas/material
with procedural species outputs. It retains the donor node hierarchy, skins, inverse-bind data,
clips and buffer payloads (including unreferenced data). These include the project's earlier
orientation/scale, approximate rig/clip and fin changes documented under Clownfish above.
The inventory pins every output, the exact generator and donor, and independently verifies
retained JSON and all 27 retained donor buffer views for each of the nine outputs.

On 2026-11-06 the user explicitly confirmed all Gaussian-splat references mentioned for
these nine species are theirs to share. The generator does not read a raw splat file;
its species specifications and procedural atlas code supply the new geometry/colors.
Individual external reference files/capture hashes were not supplied; no identity is invented.
This records custom-owned reference permission and donor attribution, not species,
material, rig, animation or final scene acceptance. This metadata handoff does not
promote or copy the nine candidate binaries into the clean delivery branch.

## Sand functional-study scope clarification (AQ-70.12)

The experimental sand module generates seeded procedural PBR maps in code. The
[functional GPU report](../../../docs/asset-evidence/aq70-12/functional-review.json)
verifies source integration and temporal invariants only. No scanned/photo-derived
map, 1–2mm physical calibration, tiling quality, final sand art or budget criterion
has been accepted. Earlier reference/calibration descriptions are not evidence of
those gates. The clean delivery keeps the module separate from the main aquarium.

## Custom central limestone arch — AQ-94

`src/rendering/assets/corals/custom-rocks/reef-center-arch.glb` is original project
geometry and custom procedural carbonate/normal/roughness textures ($0, no
imported imagery). Packed Blender source and raw override are committed under
`splat-fish/blend/reef-center-arch.blend` and `splat-fish/overrides/reef-center-arch.glb`.
The separate custom-rock registry pins native, generator, raw export and installed
package hashes. This additive background module is used in the laptop reef;
phone retains the taller single island. It does not replace the supplied Gemini
foundations or claim completion of the modular library/final reef art.

## Custom Acropora-like antler colony — AQ-70.11

`src/rendering/assets/corals/custom-colonies/reef-acropora-antler.glb` is original
project geometry with original baked tissue/normal/roughness maps and raw coral
masks. No external imagery or paid assets. The selected main left crest uses this
colony; the supplied canonical models remain preserved. Packed Blender source,
raw override, original generator and PNG bake copies are committed under the
reserved `splat-fish/blend/reef-acropora-antler*` / `overrides/reef-acropora-antler.glb`
paths. The custom-colonies registry pins source/package hashes. Its morphology
and comparison scale are chosen art, without exact species/physical calibration
or whole-fish clearance claims. Root approved this bounded pilot before promotion;
full eight-archetype/two-variant photorealism acceptance remains open.

## Custom bushy Acropora-like colony — AQ-70.11

`src/rendering/assets/corals/custom-colonies/reef-acropora-corymbose.glb` uses
original project geometry and original procedural/baked PBR maps ($0). Its
self-contained authoring generator derives the existing original antler baking
workflow while building a different, wider branching graph. No external imagery
or model was imported. Packed native, raw override, PNG bakes, generator and
source-hashed separate registry are committed together; the main right crest05
uses the model. All canonical/supplied models and antler source remain preserved.
Root reviewed the matched neutral render and isolated laptop scene before
promotion. The chosen comparison height and morphology do not certify taxonomy,
physical scale, all-archetype realism, runtime budgets or animated clearance.

## Original flowing torch colony — AQ-70.11

`custom-colonies/reef-euphyllia-flowing-torch.glb` is original project geometry
and procedural PBR tissue/skeleton imagery ($0; no external visual asset).
`build_reef_euphyllia_flowing_torch.py` creates the packed native under
`splat-fish/blend/` and raw override under `splat-fish/overrides/`; the separate
registry pins native/export/generator/package hashes. The main left LPS-mid01
uses it. Explicit soft crown and rigid skeleton roles preserve raw coral masks,
restrained transmission and separate skeleton appearance. Root accepted a bounded
neutral/native morphology step before promotion; full physical scale, tissue
rubric, variant, support and rendering-budget requirements remain open.

## Additional custom coral colonies (anchor hammer, whorled Montipora, meandroid brain, colonial zoanthid) — AQ-70.11

- `custom-colonies/reef-euphyllia-anchor-hammer.glb` (`28,116` triangles, `1,507,832` bytes),
  `custom-colonies/reef-montipora-whorled-plate.glb` (`21,950` triangles, `1,744,376` bytes),
  `custom-colonies/reef-brain-meandroid-diploria.glb` (`24,000` triangles, `2,273,252` bytes),
  and `custom-colonies/reef-zoanthid-colonial-mat.glb` (`28,452` triangles, `1,851,136` bytes)
  are original project geometry and procedural/baked PBR maps ($0; no external
  visual assets).
- Packed native `.blend` sources, texture PNGs, and raw `.glb` overrides are
  persisted under `splat-fish/blend/` and `splat-fish/overrides/`, synced into
  `custom-colonies/manifest.json` with SHA-256 lineage, and mounted on the left
  island's primary sockets (`socket_lps_mid_03`, `socket_plate_ledge_01`,
  `socket_brain_apron_01`, `socket_soft_mat_01`). Canonical `corals/` assets
  remain preserved; full rubric, two-variant, physical scale, and budget
  acceptance remain open for Root review.

- **`AQ-70.11` Right-Island variant colonies (`reef-acropora-tabular-plate`, `reef-montipora-tier-shelf`, `reef-brain-fleshy-lobophyllia`, `reef-zoanthid-palythoa-cluster`)**:
  - Original **$0** procedural 3D geometry and baked PBR texture maps authored from scratch in Blender (`build_reef_acropora_tabular_plate.py`, `build_reef_montipora_tier_shelf.py`, `build_reef_brain_fleshy_lobophyllia.py`, `build_reef_zoanthid_palythoa_cluster.py`; packed sources under `src/rendering/assets/splat-fish/blend/`).
  - Synced into `src/rendering/assets/corals/custom-colonies/`:
    - `reef-acropora-tabular-plate.glb`: `24,821` triangles, `2,382,948` bytes (`branching-sps`, `socket_sps_crest_04`)
    - `reef-montipora-tier-shelf.glb`: `21,324` triangles, `1,607,356` bytes (`plating-sps`, `socket_plate_ledge_04`)
    - `reef-brain-fleshy-lobophyllia.glb`: `24,000` triangles, `2,218,308` bytes (`mounded-lps`, `socket_brain_apron_04`)
    - `reef-zoanthid-palythoa-cluster.glb`: `27,812` triangles, `1,751,772` bytes (`zoanthid-mat`, `socket_soft_mat_02`)
  - **`AQ-70.11` Host-Anemone two-variant BTA batch (`reef-anemone-rose-bta`, `reef-anemone-sunburst-bta`)**:
    - Original **$0** procedural 3D geometry and baked PBR texture maps authored from scratch in Blender (`build_reef_anemone_rose_bta.py`, `build_reef_anemone_sunburst_bta.py`; packed sources under `src/rendering/assets/splat-fish/blend/`).
    - `reef-anemone-rose-bta.glb`: `26,192` triangles, `1,679,172` bytes (`host-anemone`, `socket_anemone_crevice_01` on Left Island)
    - `reef-anemone-sunburst-bta.glb`: `27,120` triangles, `1,742,476` bytes (`host-anemone` Variant #2 mounted at `socket_lps_mid_05` on Right Island)
  - **`AQ-70.11` LPS & SPS 4-colony upgrade batch (`reef-euphyllia-gold-torch`, `reef-euphyllia-branching-frogspawn`, `reef-acropora-staghorn-thicket`, `reef-acanthastrea-lordhowensis`)**:
    - Original **$0** procedural 3D geometry and baked PBR texture maps authored from scratch in Blender (`build_reef_euphyllia_gold_torch.py`, `build_reef_euphyllia_branching_frogspawn.py`, `build_reef_acropora_staghorn_thicket.py`, `build_reef_acanthastrea_lordhowensis.py`; packed sources under `src/rendering/assets/splat-fish/blend/`).
    - `reef-euphyllia-gold-torch.glb`: `25,604` triangles, `1,610,836` bytes (`tentaculate-lps`, `socket_lps_mid_02`)
    - `reef-euphyllia-branching-frogspawn.glb`: `24,822` triangles, `1,672,372` bytes (`tentaculate-lps`, `socket_lps_mid_04`)
    - `reef-acropora-staghorn-thicket.glb`: `19,648` triangles, `1,841,052` bytes (`branching-sps`, `socket_sps_crest_03`)
    - `reef-acanthastrea-lordhowensis.glb`: `20,480` triangles, `1,503,816` bytes (`mounded-lps`, `socket_brain_apron_02`)
  - **`AQ-70.11` Final 6-colony socket-completion batch (`23/23` primary mounts custom Blender assets)**:
    - Original **$0** procedural 3D geometry and procedural/baked PBR texture maps authored from scratch in Blender (`build_reef_acropora_violet_millepora.py`, `build_reef_stylophora_magenta_club.py`, `build_reef_montipora_undata_cap.py`, `build_reef_montipora_sunset_shelf.py`, `build_reef_goniopora_flowerpot_lps.py`, `build_reef_favia_war_coral.py`; packed sources under `src/rendering/assets/splat-fish/blend/`).
    - `reef-acropora-violet-millepora.glb`: `25,096` triangles, `2,272,348` bytes (`branching-sps`, `socket_sps_crest_02`)
    - `reef-stylophora-magenta-club.glb`: `16,184` triangles, `1,764,308` bytes (`branching-sps`, `socket_sps_crest_06`)
    - `reef-montipora-undata-cap.glb`: `15,120` triangles, `1,555,064` bytes (`plating-sps`, `socket_plate_ledge_02`)
    - `reef-montipora-sunset-shelf.glb`: `14,236` triangles, `1,462,592` bytes (`plating-sps`, `socket_plate_ledge_03`)
    - `reef-goniopora-flowerpot-lps.glb`: `20,536` triangles, `1,660,916` bytes (`tentaculate-lps`, `socket_lps_mid_06`)
    - `reef-favia-war-coral.glb`: `20,480` triangles, `1,500,424` bytes (`mounded-lps`, `socket_brain_apron_03`)
  - **`AQ-70.11` Broad-coverage filler & carpet coral batch (`reef-seriatopora-pink-birdsnest`, `reef-pocillopora-cauliflower-bush`, `reef-sinularia-finger-leather`, `reef-xenia-pulsing-plume`)**:
    - Original **$0** procedural 3D geometry and packed `512×512` / `256×256` PBR texture maps authored from scratch in Blender 5.2.3 LTS (`build_reef_seriatopora_pink_birdsnest.py`, `build_reef_pocillopora_cauliflower_bush.py`, `build_reef_sinularia_finger_leather.py`, `build_reef_xenia_pulsing_plume.py`; packed sources under `src/rendering/assets/splat-fish/blend/` and overrides under `src/rendering/assets/splat-fish/overrides/`).
    - `reef-seriatopora-pink-birdsnest.glb`: `7,428` triangles, `683,772` bytes (`coral-rigid`)
    - `reef-pocillopora-cauliflower-bush.glb`: `6,720` triangles, `526,136` bytes (`coral-rigid`)
    - `reef-sinularia-finger-leather.glb`: `9,536` triangles, `822,888` bytes (`coral-soft` + `coral-rigid`)
    - `reef-xenia-pulsing-plume.glb`: `14,304` triangles, `1,094,672` bytes (`coral-soft` + `coral-rigid`)
  - Canonical `corals/` assets remain preserved; look-dev captures, physical scale/rubric evaluation, and Root approval remain pending.

## Clean-up-crew reef invertebrates (Trochus snail, scarlet hermit crab, emerald crab, cleaner shrimp) — `AQ-109` (Phase 1)

- Original **$0** rigged and animated 3D invertebrate geometry and `512×512` procedural PBR texture maps (BaseColor, Normal, packed ORM) authored from scratch in Blender (`invertebrate_common.py`, `build_invertebrate_banded_trochus_snail.py`, `build_invertebrate_scarlet_reef_hermit_crab.py`, `build_invertebrate_emerald_mithrax_crab.py`, `build_invertebrate_scarlet_skunk_cleaner_shrimp.py`). Packed sources and textures live under `src/rendering/assets/splat-fish/blend/` and overrides under `src/rendering/assets/splat-fish/overrides/`; `blue_crab.blend` and existing canonical `fish/`, `corals/`, and `splat-fish/` catalogs remain untouched.
- Synced into `src/rendering/assets/invertebrates/` with `600×400` studio Cycles transparent WebP thumbnails in `public/fish/`:
  - `invertebrate-banded-trochus-snail.glb`: `8,268` triangles, `1,126,348` bytes, `9` joints, clip `trochus_snail_glide`, thumbnail `public/fish/banded-trochus-snail.webp`
  - `invertebrate-scarlet-reef-hermit-crab.glb`: `7,104` triangles, `1,067,576` bytes, `12` joints, clip `hermit_crab_scurry`, thumbnail `public/fish/scarlet-reef-hermit-crab.webp`
  - `invertebrate-emerald-mithrax-crab.glb`: `4,192` triangles, `1,035,928` bytes, `13` joints, clip `emerald_crab_forage`, thumbnail `public/fish/emerald-mithrax-crab.webp`
  - `invertebrate-scarlet-skunk-cleaner-shrimp.glb`: `3,880` triangles, `511,932` bytes, `13` joints, clip `cleaner_shrimp_rock`, thumbnail `public/fish/scarlet-skunk-cleaner-shrimp.webp`
- Runtime species/locomotion/UI integration (`AQ-109` Phase 2) and Root visual review remain pending.

## Flagtail grouper and predation — AQ-151 and AQ-152

The WebGPU fish uses the project-original Gemini [studio profile](../../../docs/asset-evidence/aq152/originals/flagtail-grouper.png) of *Cephalopholis urodeta*. The [art record](../../../docs/fish-art-provenance.json) identifies the archived alpha cutout and the 600 × 400 WebP picker image. The picker uses a transparent orthographic render of the rig at rest, so it shows the same shallow arc on the tail as the swimming model. The outer rays shorten toward both corners while the central ray stays at the point of the white chevron. The local photo-projection studies were comparison material only. Their source photograph by Ioannis Magouras is [Flagtail Grouper in Japan](https://commons.wikimedia.org/wiki/File:Cephalopholis_urodeta_427266313.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The shipped textures use the original studio artwork.

Run `blender --background --factory-startup --python src/rendering/modeling/build_fish_flagtail_grouper.py` with Blender 5.2.3 LTS, `cjpeg` and `cwebp` installed. The builder fits the body and fins to the profile, separates the moving pectorals from the flank and builds a recessed mouth lining. It packs lossless maps and both actions into [flagtail-grouper.blend](../assets/splat-fish/blend/flagtail-grouper.blend).

- [WebGPU model](../assets/fish/flagtail-grouper.glb) and [override](../assets/splat-fish/overrides/flagtail-grouper.glb) are identical. Each contains 14,112 triangles, 7,194 shared vertices, two primitives, 11 joints and the rotation-only swim clip. Each file is 979,036 bytes with SHA-256 `b016333673b001f5abca548d8299ab451d99e0ab2a30ec69eb344ee8e79e60db`.
- Runtime maps include 1024 × 683 color in JPEG and 603 × 402 normal and occlusion/roughness/metallic maps in PNG. The [inspection record](../assets/splat-fish/overrides/fish-flagtail-grouper-inspection.json) includes measured bounds, source hash and silhouette comparison. The [strike clip](../assets/fish/flagtail-grouper-strike-clip.json) carries 11 quaternion tracks over 1.5 seconds.
- [WebGL fallback](../assets/fish/flagtail-grouper-webgl.glb) retains the AQ-151 original with procedural 512 × 512 maps, 7,382 triangles, 4,001 vertices and 1,272,520 bytes. SHA-256 remains `3edb85c15e518f9c31a361be81c7b5beddb9c5533ad393f3172e12432cba3b83`.

### Movement references

The [species account](https://fishesofaustralia.net.au/home/species/4659) identifies small fishes and crustaceans as prey. For the [patrol and turn](../../../docs/asset-evidence/aq152/swim.webp) we used two related grouper references. [Kora27's reef footage of *Cephalopholis argus*](https://commons.wikimedia.org/wiki/File:Cephalopholis_argus_-_Павлинья_гаруппа_и_%28Pygoplites_diacanthus%29_DSCF0803.webm) shows the head turning ahead of the tail at 4.6–5.6 s and the paired fins working separately around cover at 16–17 s. [Au et al., section 2.5.2.1](https://onlinelibrary.wiley.com/doi/10.1002/aff2.70256) describe slow, level hovering and tucked fins during fast swimming in juvenile hybrid groupers. The WebGPU rig scales the authored tail stroke with speed, uses an independent sculling rhythm, and reduces drive during the glide. Angles, rates and thresholds are aquarium tuning. No reference footage is bundled.

The [real-time hunt](../../../docs/asset-evidence/aq152/hunt.webp) and [quarter-speed strike](../../../docs/asset-evidence/aq152/strike.gif) show the same staged WebGPU encounter with a royal gramma. The simulation drives both fish from their initial positions and route. When a target gets too close, the grouper can scull backward with its paired fins, a behavior recorded in [Atlantic goliath grouper, Table 2](https://www.mdpi.com/1424-8220/21/19/6392).

[Collins (2014), chapter 4, Table 4.1](https://archive.myfwc.com/Archive/Research/Saltwater/Grouper/collinsa_2014-dissertation.pdf) reports mean times of 77 ms to capture, 121 ms to peak gape and 246 ms for the whole bite in Atlantic goliath grouper feeding on moving prey. We use this larger species as a timing reference. At 24 fps the flagtail animation reaches those events 2, 3 and 6 frames after the mouth starts opening (83, 125 and 250 ms). The predator keeps moving through contact. The prey crosses the raised skull and lowered jaw at its normal size, then passes behind the lips before they close. The rest of the clip covers the initial tail stroke, braking and recovery.

## Negative Space Aquascape (NSA) modular live-rock library — `AQ-94`

- Original **$0** procedural calcium-carbonate live-rock geometry and shared `2048×2048` 4-quadrant PBR trim sheet (`textures/reef-nsa-trim-2048-{albedo,normal,orm}.jpg`) authored from scratch in Blender (`reef_nsa_trim_sheet.py`, `build_reef_nsa_*.py`; packed sources in `src/rendering/assets/splat-fish/blend/` and overrides in `src/rendering/assets/splat-fish/overrides/`). Canonical `corals/`, `corals/manifest.json`, `splat-fish/manifest.json`, and `reef-center-arch.glb` remain untouched.
- Synced into `src/rendering/assets/corals/custom-rocks/` (`manifest.json`, `8` modules total including `reef-center-arch`), each grounded flush at `boundsM.min[1] = 0`, `aoSource: 'texture'`, zero rejected sockets, and byte-identical embedded `2048×2048` JPEG textures:
  - `reef-nsa-pinnacle-spire.glb`: `14,526` triangles, `1,617,840` bytes (`0.6736 × 0.7157 × 0.3702` m; sockets `socket_plate_ledge_21`, `socket_sps_crest_21`)
  - `reef-nsa-cantilever-shelf.glb`: `11,524` triangles, `1,546,096` bytes (`0.7109 × 0.2705 × 0.3587` m; sockets `socket_lps_mid_21`, `socket_plate_ledge_22`)
  - `reef-nsa-cave-buttress.glb`: `19,458` triangles, `1,771,648` bytes (`0.8377 × 0.5091 × 0.3491` m; socket `socket_lps_mid_22`)
  - `reef-nsa-bommie-mound.glb`: `14,606` triangles, `1,645,744` bytes (`0.6291 × 0.3813 × 0.3730` m; sockets `socket_brain_apron_21`, `socket_soft_mat_21`)
  - `reef-nsa-rubble-talus.glb`: `7,210` triangles, `1,420,888` bytes (`0.4061 × 0.0917 × 0.2936` m; substrate rubble apron, `0` sockets)
  - `reef-nsa-high-arch-span.glb`: `18,578` triangles, `1,735,588` bytes (`0.8790 × 0.6393 × 0.3921` m; sockets `socket_sps_crest_22`, `socket_plate_ledge_23`)
  - `reef-nsa-encrusting-ledge.glb`: `10,564` triangles, `1,513,116` bytes (`0.6908 × 0.2486 × 0.3702` m; sockets `socket_brain_apron_22`, `socket_soft_mat_22`)
- Runtime pinnacle-canyon full-scape composition and Root visual/budget acceptance remain pending.

## Sculpted fish eye/gill/mouth anatomy & `512×512` biological PBR maps — `AQ-91` (Batches 1–3; all 11 remaining `splat-fish` species complete)

- Original **$0** 3D anatomical head sculpts (convex glossy cornea dome + orbital socket rim, curved operculum gill cover + recessed gill slit, species-matched buccal mouth lips/cleft) and `512×512` 24-bit RGB PNG PBR maps (BaseColor, biological Normal with scales/lateral line/fin rays/head anatomy, packed ORM with `0.035` cornea roughness) authored in Blender 5.2.3 LTS (`fish_head_sculpt_common.py`, `build_fish_*.py`; packed sources in `src/rendering/assets/splat-fish/blend/` and overrides in `src/rendering/assets/splat-fish/overrides/`). `blue-green-chromis.glb` (`AQ-107`) and `learned-shape-guide.json` remain untouched via `sync-blender-override.mjs --fish-overrides`.
- Batch 1 synced in `src/rendering/assets/splat-fish/`:
  - `flame-angelfish.glb`: `11,664` triangles, `999,592` bytes (`0.953` MiB)
  - `copperband-butterflyfish.glb`: `10,306` triangles, `966,924` bytes (`0.922` MiB)
  - `banggai-cardinalfish.glb`: `7,076` triangles, `886,908` bytes (`0.846` MiB)
- Batch 2 synced in `src/rendering/assets/splat-fish/`:
  - `royal-gramma.glb`: `10,484` triangles, `925,256` bytes (`0.882` MiB)
  - `firefish.glb`: `8,403` triangles, `788,460` bytes (`0.752` MiB)
  - `lyretail-anthias.glb`: `9,739` triangles, `840,420` bytes (`0.801` MiB)
  - `six-line-wrasse.glb`: `12,107` triangles, `963,144` bytes (`0.919` MiB)
- Batch 3 synced in `src/rendering/assets/splat-fish/`:
  - `mccoskers-flasher-wrasse.glb`: `9,639` triangles, `937,420` bytes (`0.894` MiB)
  - `mandarin-dragonet.glb`: `9,279` triangles, `1,026,052` bytes (`0.979` MiB)
  - `yellow-watchman-goby.glb`: `10,405` triangles, `886,676` bytes (`0.846` MiB)
  - `tailspot-blenny.glb`: `11,140` triangles, `936,936` bytes (`0.894` MiB)
- All `11/11` previously un-modeled `splat-fish` species (`12/13` overridden total alongside `blue-tang` + preserved `AQ-107` `blue-green-chromis`) are sculpted and synced; Root visual/native review remains pending.

## Standalone Blender starter & license-safe sailfin tang overrides — `AQ-91` / `AQ-70.9`

- Original **$0** watertight 3D sculpted, 8-joint rigged, animated, and `512×512` 24-bit RGB PNG PBR-textured (`BaseColor`, biological `Normal`, packed `ORM` with `0.035` cornea roughness) overrides authored from scratch in Blender 5.2.3 LTS (`fish_from_reference_common.py`, `build_fish_{yellow_tang,ocellaris_clownfish,desjardins_sailfin_tang}.py`; packed sources in `src/rendering/assets/splat-fish/blend/` and overrides in `src/rendering/assets/splat-fish/overrides/`):
  - `overrides/yellow-tang.glb`: `12,800` triangles, `773,664` bytes (`0.738` MiB), SHA-256 `6e3060cf377e80ec26a2a5b7c53db8856924df8ebf33695f22f927aaa44ad592`, clip `yellow_tang_labriform_swim` (reconstructed from project-original `public/fish/yellow-tang.webp`)
  - `overrides/ocellaris-clownfish.glb`: `12,580` triangles, `819,648` bytes (`0.782` MiB), SHA-256 `173d767ebdd241b6983c05b0e527af1176fe2f3c5cdccabfcb0af164ec791ef3`, clip `clownfish_subcarangiform_swim` (reconstructed from project-original `public/fish/ocellaris-clownfish.webp`)
  - `overrides/desjardins-sailfin-tang.glb`: `13,184` triangles, `940,252` bytes (`0.897` MiB), SHA-256 `5ffd16a9396767fc6a77263eaddd8e0316eb4e7a495761b232311a59bd09ca1e`, clip `zebrasoma_labriform_swim` (100% original procedural Zebrasoma desjardinii artwork synthesized in `build_fish_desjardins_sailfin_tang.py`, delivered as a license-clean replacement candidate for the `CC-BY-NC-4.0`-flagged `download_testing_copies/zebrasoma_desjardinii-copy.glb`)
- These measurements describe the historical eight-joint revisions. AQ-168 superseded the clownfish and sailfin overrides with the eleven-joint models below.

## Photorealistic Hawaiian Yellow tang & Regal blue tang — `AQ-70.9`

- Original **$0** sculpted, 11-joint rigged, animated, and high-resolution PBR-textured hero tangs authored in Blender 5.2.3 LTS from project-original studio lateral profiles archived at `docs/asset-evidence/aq70-9/originals/{yellow-tang,blue-tang}.png` (see [docs/fish-art-provenance.json](../../../docs/fish-art-provenance.json)). Each model uses two shared-vertex primitives (opaque body/median fins + `BLEND` translucent 3D pectoral paddles over a reconstructed flank), convex 3D eyes with `0.06` mapped cornea roughness, sculpted opercula and hinged jaw, `1024×683` 4:4:4 JPEG BaseColor, and `603×402` PNG Normal + packed ORM maps:
  - **Yellow tang (*Zebrasoma flavescens*)**: [WebGPU model](../assets/fish/yellow-tang.glb) and [override](../assets/splat-fish/overrides/yellow-tang.glb) (`7,816` triangles, `3,960` vertices, `638,288` bytes, SHA-256 `fb481ea0161c16996e2ec0c2047bc0cebc660aef77fbcf2819d8bf807293db15`, clip `yellow_tang_labriform_swim`, packed source [yellow-tang.blend](../assets/splat-fish/blend/yellow-tang.blend), picker thumbnail `public/fish/yellow-tang.webp`). Rebuild via `blender --background --python src/rendering/modeling/build_fish_yellow_tang.py`.
  - **Regal blue tang (*Paracanthurus hepatus*)**: [WebGPU model](../assets/fish/blue-tang.glb) and [override](../assets/splat-fish/overrides/blue-tang.glb) (`8,228` triangles, `4,162` vertices, `729,196` bytes, SHA-256 `e3b903b27f0cfa170a57b72d2ca6b6ca04dce74610943f7b8642322d8ab282a1`, clip `blue_tang_labriform_swim`, packed source [blue-tang.blend](../assets/splat-fish/blend/blue-tang.blend), picker thumbnail `public/fish/blue-tang.webp`). Rebuild via `blender --background --python src/rendering/modeling/build_fish_blue_tang.py`.
- **WebGL fallback preserved unchanged**: When WebGPU is unavailable, `src/rendering/scene/aquarium.ts` retains `src/rendering/proof/candidate-real-tang.glb` (Yellow tang) and `src/rendering/assets/splat-fish/blue-tang.glb` (Blue tang) unchanged.

## Photorealistic Royal gramma, Banggai cardinalfish & Snowflake moray polish — `AQ-70.10` / `AQ-106`

- Original **$0** sculpted, 11-joint rigged, animated, and high-resolution PBR-textured models authored in Blender 5.2.3 LTS from project-original studio lateral profiles archived at `docs/asset-evidence/aq70-10/originals/{royal-gramma,banggai-cardinalfish}.png` (see [docs/fish-art-provenance.json](../../../docs/fish-art-provenance.json)). Each model ships two shared-vertex primitives (opaque body/median fins + `BLEND` translucent 3D pectoral paddles over a reconstructed flank), convex 3D eyes (`0.06` cornea roughness), sculpted opercula and hinged jaw, `1024×683` 4:4:4 JPEG BaseColor, and `603×402` PNG Normal + packed ORM maps:
  - **Royal gramma (*Gramma loreto*)**: [WebGPU model](../assets/fish/royal-gramma.glb) and [override](../assets/splat-fish/overrides/royal-gramma.glb) (`6,012` triangles, `3,074` vertices, `549,672` bytes, SHA-256 `4d7c3e34e820f23f0a862731353110ddf240e2befc349d1c49630ba69a1c02f9`, clip `royal_gramma_subcarangiform_swim`, packed source [royal-gramma.blend](../assets/splat-fish/blend/royal-gramma.blend), picker thumbnail `public/fish/royal-gramma.webp`).
  - **Banggai cardinalfish (*Pterapogon kauderni*)**: [WebGPU model](../assets/fish/banggai-cardinalfish.glb) and [override](../assets/splat-fish/overrides/banggai-cardinalfish.glb) (`6,632` triangles, `3,386` vertices, `605,620` bytes, SHA-256 `0fd3565047d8b5df4ee5aeb8fce9f48cbfd385fb8e2bbae52e2b1c79a3d703e6`, clip `banggai_banner_hover_swim`, packed source [banggai-cardinalfish.blend](../assets/splat-fish/blend/banggai-cardinalfish.blend), picker thumbnail `public/fish/banggai-cardinalfish.webp`).
- **Snowflake moray eel (*Echidna nebulosa*)**: replaced the unverified legacy picker thumbnail `public/fish/snowflake-moray-eel.webp` with a 100% project-original `$0` Cycles studio render (`14,618` bytes, SHA-256 `8d8e50830454eac45c89f0d3efb4eca948dfe6cf313707859797767c6567dec7`) from `src/rendering/assets/splat-fish/blend/snowflake-moray-eel.blend`, and refined WebGPU shading in `src/rendering/scene/webgpu-species-polish.ts` to accentuate the authored Cycles-baked dendritic black-and-gold rosettes directly without procedural plaid interference.
- **WebGL fallback preserved unchanged**: When WebGPU is unavailable, `src/rendering/scene/aquarium.ts` retains `src/rendering/assets/splat-fish/{royal-gramma,banggai-cardinalfish}.glb` unchanged.

## Photorealistic original Ocellaris clownfish & Desjardins' sailfin tang — `AQ-168`

- Original **$0** sculpted, 11-joint rigged, animated, and high-resolution PBR-textured models authored in Blender 5.2.3 LTS from project-original studio lateral profiles archived at `docs/asset-evidence/aq70-9/originals/ocellaris-clownfish.png` and `docs/asset-evidence/aq168/originals/desjardins-sailfin-tang.png` (see [docs/fish-art-provenance.json](../../../docs/fish-art-provenance.json)), replacing the final `CC-BY-NC-4.0` Sketchfab testing copies on WebGPU and WebGL. Each model ships two shared-vertex primitives (opaque body/median fins + `BLEND` translucent 3D pectoral paddles seated flush on a cleanly reconstructed flank), convex 3D eyes with glossy mapped cornea roughness, sculpted opercula and hinged jaw, `1024×683` 4:4:4 JPEG BaseColor, and `603×402` PNG Normal + packed ORM maps:
  - **Ocellaris clownfish (*Amphiprion ocellaris*)**: [Runtime model](../assets/fish/ocellaris-clownfish.glb) and [override](../assets/splat-fish/overrides/ocellaris-clownfish.glb) (`7,472` triangles, `3,789` vertices, `678,316` bytes, SHA-256 `f50c6c44ce50472c62e7a51db3788a8ecc73cb46313b1fc55babc27c4b96d352`, clip `clownfish_subcarangiform_swim`, packed source [ocellaris-clownfish.blend](../assets/splat-fish/blend/ocellaris-clownfish.blend), picker thumbnail `public/fish/ocellaris-clownfish.webp`). Rebuild via `blender --background --python src/rendering/modeling/build_fish_ocellaris_clownfish.py`.
  - **Desjardins' sailfin tang (*Zebrasoma desjardinii*)**: [Runtime model](../assets/fish/desjardins-sailfin-tang.glb) and [override](../assets/splat-fish/overrides/desjardins-sailfin-tang.glb) (`10,108` triangles, `5,098` vertices, `921,156` bytes, SHA-256 `fcda654cffd4afa643542ad79c5ff6a1d2b1a6345186a9c9330ef757b1863120`, clip `sailfin_tang_labriform_swim`, packed source [desjardins-sailfin-tang.blend](../assets/splat-fish/blend/desjardins-sailfin-tang.blend), picker thumbnail `public/fish/desjardins-sailfin-tang.webp`). Rebuild via `blender --background --python src/rendering/modeling/build_fish_desjardins_sailfin_tang.py`.
- AQ-189 uses the same two GLBs and fin pivots on WebGPU and WebGL. A runtime material adjustment deepens the orange areas of the clownfish. The source meshes and textures are unchanged.

## Photorealistic Flame angelfish, Copperband butterflyfish, Mandarin dragonet & Lyretail anthias — `AQ-169`

- Original **$0** sculpted, 11-joint rigged, animated, and high-resolution PBR-textured models authored in Blender 5.2.3 LTS (`fish_studio_profile_common.py` + species builders) from project-original studio lateral profiles archived at `docs/asset-evidence/aq169/originals/{flame-angelfish,copperband-butterflyfish,mandarin-dragonet,lyretail-anthias}.png` (see [docs/fish-art-provenance.json](../../../docs/fish-art-provenance.json)). Each model ships two shared-vertex primitives (opaque body/median fins + `BLEND` translucent 3D pectoral paddles seated flush on a reconstructed flank), convex glossy eyes, sculpted opercula and hinged jaw, `1024×683` 4:4:4 JPEG BaseColor, and `603×402` PNG Normal + packed ORM maps:
  - **Flame angelfish (*Centropyge loricula*)**: [WebGPU model](../assets/fish/flame-angelfish.glb) and [override](../assets/splat-fish/overrides/flame-angelfish.glb) (`4,956` vertices, `796,688` bytes, SHA-256 `7ea27bcdd8042f6945d1aee37fc4a715fe188a41afff317f1860d9aed2c9a729`, clip `flame_angelfish_reef_swim`, packed source [flame-angelfish.blend](../assets/splat-fish/blend/flame-angelfish.blend), picker thumbnail `public/fish/flame-angelfish.webp`).
  - **Copperband butterflyfish (*Chelmon rostratus*)**: [WebGPU model](../assets/fish/copperband-butterflyfish.glb) and [override](../assets/splat-fish/overrides/copperband-butterflyfish.glb) (`4,970` vertices, `797,920` bytes, SHA-256 `4e432e474a11d24bf5d38758c48208843cd6a2a77eb48f56604184bcb973794f`, clip `copperband_butterflyfish_glide_swim`, packed source [copperband-butterflyfish.blend](../assets/splat-fish/blend/copperband-butterflyfish.blend), picker thumbnail `public/fish/copperband-butterflyfish.webp`).
  - **Mandarin dragonet (*Synchiropus splendidus*)**: [WebGPU model](../assets/fish/mandarin-dragonet.glb) and [override](../assets/splat-fish/overrides/mandarin-dragonet.glb) (`5,060` vertices, `784,264` bytes, SHA-256 `8b6fe6a7a7a0ca6f95fccf0b934f64f276a7958cd03a072d438b38a1b36fdd2d`, clip `mandarin_dragonet_hover_swim`, packed source [mandarin-dragonet.blend](../assets/splat-fish/blend/mandarin-dragonet.blend), picker thumbnail `public/fish/mandarin-dragonet.webp`).
  - **Lyretail anthias (*Pseudanthias squamipinnis*)**: [WebGPU model](../assets/fish/lyretail-anthias.glb) and [override](../assets/splat-fish/overrides/lyretail-anthias.glb) (`4,930` vertices, `670,112` bytes, SHA-256 `f0005ba9e6b5a3f728deae0d249f8238efc9341d531515ae7566d8aad4d4cf28`, clip `lyretail_anthias_school_swim`, packed source [lyretail-anthias.blend](../assets/splat-fish/blend/lyretail-anthias.blend), picker thumbnail `public/fish/lyretail-anthias.webp`).
- **WebGL fallback preserved unchanged**: When WebGPU is unavailable, `src/rendering/scene/aquarium.ts` retains `src/rendering/assets/splat-fish/{flame-angelfish,copperband-butterflyfish,mandarin-dragonet,lyretail-anthias}.glb` byte-identical.

## Original Spotted garden eel (*Heteroconger hassi*) — `AQ-170`

- Original **$0** sculpted, 9-joint tail-to-head burrow-rigged, animated (`garden_eel_burrow_sway`), and procedural biological PBR-textured (`1024×1024` sRGB BaseColor + `512×512` scaleless Normal + packed ORM with `0.05` glossy eye cornea roughness) model authored from scratch in Blender 5.2.3 LTS (`src/rendering/modeling/build_fish_spotted_garden_eel.py`). Ships identically at [WebGPU/WebGL model](../assets/fish/spotted-garden-eel.glb) and [override](../assets/splat-fish/overrides/spotted-garden-eel.glb), packed source [spotted-garden-eel.blend](../assets/splat-fish/blend/spotted-garden-eel.blend), contract report `overrides/fish-spotted-garden-eel-inspection.json`, and `600×400` Cycles studio picker thumbnail `public/fish/spotted-garden-eel.webp`.

## Live-rock surface detail

The default islands and their rubble use a local texture derived from Rob Tuytel’s *Coral Ground 02*. The red channel carries grayscale diffuse detail, green carries ambient occlusion, and blue carries relief. Poly Haven distributes the source under CC0 1.0. [Asset](https://polyhaven.com/a/coral_ground_02) · [License](https://polyhaven.com/license) · [Source and derivative hashes](../assets/corals/textures/coral-ground-detail.json)

## Sand substrate photogrammetry — AQ-70.12

The legacy development view uses color, OpenGL normal and roughness derivatives of Ground052 from ambientCG under CC0 1.0 Universal. The maps were reduced to 512 × 512 and graded for submerged sand. [Source files, license and hashes](../assets/substrate/README.md).

## Legacy fish asset pruning & license audit — `AQ-204`

- Pruned unreferenced `src/rendering/assets/fish/download_testing/` (`24.1 MiB`, including the superseded `CC-BY-NC-4.0`-flagged `zebrasoma_desjardinii.glb` reference) and `src/rendering/assets/fish/download_testing_copies/` (`4.7 MiB`), plus the six superseded legacy 7-bone `src/rendering/assets/fish/fish-*.glb` duplicates (`7.9 MiB`) replaced by the `$0` original 11-bone studio-profile models in `AQ-70.9`, `AQ-70.10`, `AQ-168`, and `AQ-169`.
- Updated `src/rendering/assets/fish/manifest.json` and paired `fish-*-inspection.json` reports to verify the six active production GLBs while keeping all WebGPU (`modelUrls`) and WebGL (`webglFallbackModels`) runtime assets intact. Every remaining bundled asset in the repository is verified `CC0`, `CC-BY 4.0`, or `$0` project-original.

## Photorealistic Blue-green chromis, Firefish & McCosker's flasher wrasse — `AQ-191`

- Original **$0** sculpted, 11-joint rigged, animated, and high-resolution PBR-textured models authored in Blender 5.2.3 LTS (`fish_studio_profile_common.py` + species builders) from project-original studio lateral profiles archived at `docs/asset-evidence/aq191/originals/{blue-green-chromis,firefish,mccoskers-flasher-wrasse}.png` (see [docs/fish-art-provenance.json](../../../docs/fish-art-provenance.json)). Each model ships two shared-vertex primitives (opaque body/median fins + `BLEND` translucent 3D pectoral paddles seated flush on a reconstructed flank), convex glossy eyes, sculpted opercula and hinged jaw, `1024×683` 4:4:4 JPEG BaseColor, and `603×402` PNG Normal + packed ORM maps:
  - **Blue-green chromis (*Chromis viridis*)**: [WebGPU model](../assets/fish/blue-green-chromis.glb) and [override](../assets/splat-fish/overrides/blue-green-chromis.glb) (`9,548` triangles, `4,824` vertices, `719,240` bytes, SHA-256 `e449b6a81ab0f005844f9db9f9ecd3b8459682dba1797298e2e2251cfa84cab7`, clip `blue_green_chromis_school_swim`, packed source [blue-green-chromis.blend](../assets/splat-fish/blend/blue-green-chromis.blend), picker thumbnail `public/fish/blue-green-chromis.webp`).
  - **Firefish (*Nemateleotris magnifica*)**: [WebGPU model](../assets/fish/firefish.glb) and [override](../assets/splat-fish/overrides/firefish.glb) (`10,164` triangles, `5,130` vertices, `628,220` bytes, SHA-256 `a69002edc70f1bb90832b75d617ae4d0652e86752a07a24e6abcc3450f50c170`, clip `firefish_dart_hover_swim`, packed source [firefish.blend](../assets/splat-fish/blend/firefish.blend), picker thumbnail `public/fish/firefish.webp`).
  - **McCosker's flasher wrasse (*Paracheilinus mccoskeri*)**: [WebGPU model](../assets/fish/mccoskers-flasher-wrasse.glb) and [override](../assets/splat-fish/overrides/mccoskers-flasher-wrasse.glb) (`10,424` triangles, `5,258` vertices, `794,420` bytes, SHA-256 `c5fa49622742cc23968967c5dff891f158690647aa7f9c48ab1b835e990081b1`, clip `mccoskers_flasher_wrasse_swim`, packed source [mccoskers-flasher-wrasse.blend](../assets/splat-fish/blend/mccoskers-flasher-wrasse.blend), picker thumbnail `public/fish/mccoskers-flasher-wrasse.webp`).
- **WebGL fallback preserved unchanged**: When WebGPU is unavailable, `src/rendering/scene/fish-models.ts` retains `src/rendering/assets/splat-fish/{blue-green-chromis,firefish,mccoskers-flasher-wrasse}.glb` byte-identical.

## Photorealistic Yellow watchman goby, Tailspot blenny & Six-line wrasse — `AQ-192`

- Original **$0** sculpted, 11-joint rigged, animated, and high-resolution PBR-textured models authored in Blender 5.2.3 LTS (`fish_studio_profile_common.py` + species builders) from project-original studio lateral profiles archived at `docs/asset-evidence/aq192/originals/{yellow-watchman-goby,tailspot-blenny,six-line-wrasse}.png` (see [docs/fish-art-provenance.json](../../../docs/fish-art-provenance.json)), completing full photorealistic studio-profile parity across all 19 reef fish species. Each model ships two shared-vertex primitives (opaque body/median fins + `BLEND` translucent 3D pectoral paddles seated flush on a reconstructed flank), convex glossy eyes, sculpted opercula and hinged jaw, `1024×683` 4:4:4 JPEG BaseColor, and `603×402` PNG Normal + packed ORM maps:
  - **Yellow watchman goby (*Cryptocentrus cinctus*)**: [WebGPU model](../assets/fish/yellow-watchman-goby.glb) and [override](../assets/splat-fish/overrides/yellow-watchman-goby.glb) (`10,376` triangles, `5,238` vertices, `736,148` bytes, SHA-256 `f2a8b0ed14760a19a4203a63f0e838546fa87103c5e47ecf64d1b621ad98b59a`, clip `watchman_goby_benthic_swim`, packed source [yellow-watchman-goby.blend](../assets/splat-fish/blend/yellow-watchman-goby.blend), picker thumbnail `public/fish/yellow-watchman-goby.webp`).
  - **Tailspot blenny (*Ecsenius stigmatura*)**: [WebGPU model](../assets/fish/tailspot-blenny.glb) and [override](../assets/splat-fish/overrides/tailspot-blenny.glb) (`9,944` triangles, `5,016` vertices, `657,432` bytes, SHA-256 `55c0bf166f1e6b3be23e96b1c5d79f7c0be7943f8910920c56d5a919cde74dbe`, clip `tailspot_blenny_sinuate_swim`, packed source [tailspot-blenny.blend](../assets/splat-fish/blend/tailspot-blenny.blend), picker thumbnail `public/fish/tailspot-blenny.webp`).
  - **Six-line wrasse (*Pseudocheilinus hexataenia*)**: [WebGPU model](../assets/fish/six-line-wrasse.glb) and [override](../assets/splat-fish/overrides/six-line-wrasse.glb) (`10,240` triangles, `5,164` vertices, `757,128` bytes, SHA-256 `5a70f523d693e5adea177e2009ee50affe197c6d2f69da03133e0f72791c8bc3`, clip `six_line_wrasse_labriform_swim`, packed source [six-line-wrasse.blend](../assets/splat-fish/blend/six-line-wrasse.blend), picker thumbnail `public/fish/six-line-wrasse.webp`).
- **WebGL fallback preserved unchanged**: When WebGPU is unavailable, `src/rendering/scene/fish-models.ts` retains `src/rendering/assets/splat-fish/{yellow-watchman-goby,tailspot-blenny,six-line-wrasse}.glb` byte-identical.

## Candy-stripe pistol shrimp (*Alpheus randalli*) & watchman goby symbiosis — `AQ-195`

- Original **$0** rigged and animated 3D invertebrate geometry and `512×512` procedural PBR texture maps (BaseColor, Normal, packed ORM) authored from scratch in Blender 5.2.3 LTS (`invertebrate_common.py`, `build_invertebrate_candy_stripe_pistol_shrimp.py`). Packed source (`src/rendering/assets/splat-fish/blend/invertebrate-candy-stripe-pistol-shrimp.blend`) and override (`src/rendering/assets/splat-fish/overrides/invertebrate-candy-stripe-pistol-shrimp.glb`) synced cleanly into `src/rendering/assets/invertebrates/manifest.json`:
  - `invertebrate-candy-stripe-pistol-shrimp.glb`: `3,932` triangles, `547,076` bytes, `13` joints, clip `pistol_shrimp_bulldoze`, thumbnail `public/fish/candy-stripe-pistol-shrimp.webp` (`600×400`, `9,916` bytes, SHA-256 `c9c2501dffb3bf9b0f750d478a379fa41120b259d3ffea83f5dd133b92b2c44c`).

## Longnose hawkfish (*Oxycirrhites typus*) & rock-crevice feather duster colony — `AQ-196`

- **Longnose hawkfish (*Oxycirrhites typus*)**: Original **$0** sculpted, 11-joint rigged, animated (`longnose_hawkfish_perch_swim`), and studio-profile PBR-textured model authored in Blender 5.2.3 LTS (`build_fish_longnose_hawkfish.py`) from the project-original studio profile archived at `docs/asset-evidence/aq196/originals/longnose-hawkfish.png`. Ships identically at [fish/longnose-hawkfish.glb](../assets/fish/longnose-hawkfish.glb) and [overrides/longnose-hawkfish.glb](../assets/splat-fish/overrides/longnose-hawkfish.glb) (`10,384` triangles, `5,236` vertices, `705,248` bytes, SHA-256 `4c82c14cebb09fe97f161432acb651c10036e3e0819261136ca577b78d135bec`), packed native source [longnose-hawkfish.blend](../assets/splat-fish/blend/longnose-hawkfish.blend), and orthographic `600×400` WebP thumbnail `public/fish/longnose-hawkfish.webp` (`26,476` bytes, SHA-256 `0e3a3c0ffde236a878aaff07f7d64d0f5ed269c69c5c7fd5c7ccbe8655702102`).
- **Rock-crevice feather duster worm colony (*Sabellastarte* sp., `reef-feather-duster-colony`)**: Original **$0** dual-primitive procedural Blender 5.2.3 LTS model (`build_reef_feather_duster_colony.py`) with packed `512×512` feather-crown and `256×256` calcareous parchment-tube PBR maps, synced via `node scripts/sync-blender-override.mjs --coral reef-feather-duster-colony --learn-guide` into `src/rendering/assets/corals/custom-colonies/reef-feather-duster-colony.glb` (`14,910` triangles, `1,551,252` bytes, packed native [reef-feather-duster-colony.blend](../assets/splat-fish/blend/reef-feather-duster-colony.blend)). Mounted on WebGPU `reef-fresh` live-rock crevices with shadow-, proximity-, and tap-reactive crown retraction; WebGL fallback remains unchanged.

## Rio Negro blackwater freshwater aquarium habitat preset — `AQ-211`

- **Original `$0` Amazonian *igapó* fish & hardscape kit** authored in Blender 5.2.3 LTS and indexed in [freshwater/manifest.json](../assets/freshwater/manifest.json) (`10` GLBs total; packed native `.blend` sources under `src/rendering/assets/splat-fish/blend/`, overrides under `src/rendering/assets/splat-fish/overrides/`, `600×400` orthographic Cycles WebP thumbnails under `public/fish-freshwater/`, and studio lateral profile sources under `docs/asset-evidence/aq211/originals/`):
  - **Heckel discus (*Symphysodon discus*)**: `freshwater/heckel-discus.glb` (`build_fish_heckel_discus.py`, `8,596` tris, 11 joints, `heckel-discus.blend`, `public/fish-freshwater/heckel-discus.webp`).
  - **Rio Negro wild angelfish (*Pterophyllum scalare*)**: `freshwater/rio-negro-angelfish.glb` (`build_fish_rio_negro_angelfish.py`, 11 joints, `rio-negro-angelfish.blend`, `public/fish-freshwater/rio-negro-angelfish.webp`).
  - **Cardinal tetra (*Paracheirodon axelrodi*)**: `freshwater/cardinal-tetra.glb` (`build_fish_cardinal_tetra.py`, 11 joints, `cardinal-tetra.blend`, `public/fish-freshwater/cardinal-tetra.webp`).
  - **Rummy-nose tetra (*Petitella bleheri*)**: `freshwater/rummy-nose-tetra.glb` (`build_fish_rummy_nose_tetra.py`, `8,332` tris, 11 joints, `rummy-nose-tetra.blend`, `public/fish-freshwater/rummy-nose-tetra.webp`).
  - **Adolfo's catfish (*Hoplisoma adolfoi*)**: `freshwater/adolfos-cory.glb` (100% procedural `build_fish_adolfos_cory.py`, 11 joints, `adolfos-cory.blend`, `public/fish-freshwater/adolfos-cory.webp`).
  - **Starlight bristlenose (*Ancistrus dolichopterus* L183)**: `freshwater/starlight-bristlenose.glb` (100% procedural `build_fish_starlight_bristlenose.py`, `5,350` tris, 11 joints, `starlight-bristlenose.blend`, `public/fish-freshwater/starlight-bristlenose.webp`).
  - **Submerged *igapó* botanical hardscape (`build_rio_negro_hardscape.py`, `rio-negro-hardscape-kit.blend`)**: `rn-buttress-root-left.glb` (`5,928` tris), `rn-galhada-branch-right.glb` (`4,084` tris), `rn-surface-root-curtain.glb` (`4,873` tris), and `rn-leaf-litter-kit.glb` (`909` tris across 4 curled broadleaf decay stages + sunken twigs, GPU-instanced over pale quartz silica sand).
- **WebGL fallback preserved unchanged**: Switching to Rio Negro Blackwater applies exclusively on WebGPU; WebGL compatibility fallback continues rendering the default Reef Tank unchanged.

## Rio Negro Phase 2A species expansion — `AQ-216`

- **4 original `$0` Amazonian blackwater species** authored in Blender 5.2.3 LTS (`fish_studio_profile_common.py`), indexed in [freshwater/manifest.json](../assets/freshwater/manifest.json) (`14` GLBs total; packed `.blend` sources under `src/rendering/assets/splat-fish/blend/`, overrides & `reef-asset-v1` inspection JSONs under `src/rendering/assets/splat-fish/overrides/`, `600×400` Cycles WebP thumbnails under `public/fish-freshwater/`, and original studio lateral profiles under `docs/asset-evidence/aq216/originals/`):
  - **Marbled hatchetfish (*Carnegiella strigata*)**: `freshwater/marbled-hatchetfish.glb` (`build_fish_marbled_hatchetfish.py`, `8,008` tris, 11 joints, `marbled-hatchetfish.blend`, `public/fish-freshwater/marbled-hatchetfish.webp`).
  - **Hockeystick pencilfish (*Nannostomus eques*)**: `freshwater/hockeystick-pencilfish.glb` (`build_fish_hockeystick_pencilfish.py`, 11 joints, `hockeystick-pencilfish.blend`, `public/fish-freshwater/hockeystick-pencilfish.webp`).
  - **Flag cichlid (*Mesonauta insignis*)**: `freshwater/flag-cichlid.glb` (`build_fish_flag_cichlid.py`, `9,460` tris, 11 joints, `flag-cichlid.blend`, `public/fish-freshwater/flag-cichlid.webp`).
  - **Cupid eartheater (*Biotodoma wavrini*)**: `freshwater/cupid-eartheater.glb` (`build_fish_cupid_eartheater.py`, `9,096` tris, 11 joints, `cupid-eartheater.blend`, `public/fish-freshwater/cupid-eartheater.webp`).

## Blood red fire shrimp (*Lysmata debelius*) & Blue tuxedo sea urchin (*Mespilia globulus*) — `AQ-217`

- Original **$0** rigged and animated 3D reef invertebrate geometry and `512×512` procedural PBR texture maps (BaseColor, Normal, packed ORM) authored from scratch in Blender 5.2.3 LTS (`invertebrate_common.py`, `build_invertebrate_blood_red_fire_shrimp.py`, `build_invertebrate_blue_tuxedo_urchin.py`). Packed sources (`src/rendering/assets/splat-fish/blend/invertebrate-{blood-red-fire-shrimp,blue-tuxedo-urchin}.blend`) and overrides (`src/rendering/assets/splat-fish/overrides/invertebrate-{blood-red-fire-shrimp,blue-tuxedo-urchin}.glb`) synced cleanly into `src/rendering/assets/invertebrates/manifest.json`:
  - `invertebrate-blood-red-fire-shrimp.glb`: `3,904` triangles, `506,056` bytes, `13` joints, clip `fire_shrimp_rock`, thumbnail `public/fish/blood-red-fire-shrimp.webp` (`600×400`, `8,622` bytes, SHA-256 `c231f0d45c7548d39f6d6b2bf301656b3d91f817ea7deac651611b1994fa6a92`).
  - `invertebrate-blue-tuxedo-urchin.glb`: `13,510` triangles, `1,200,720` bytes, `7` joints, clip `tuxedo_urchin_graze`, thumbnail `public/fish/blue-tuxedo-urchin.webp` (`600×400`, `16,840` bytes, SHA-256 `2effe2dae3e6c49a92b7f7dcb479c74287b7f68e14b15f535073d0df168f76ec`).

## Rio Negro Phase 2B complete 13-species biotope & blackwater audio — `AQ-218`

- **Final 3 original `$0` Amazonian blackwater species** authored in Blender 5.2.3 LTS (`fish_studio_profile_common.py`), completing all **13/13** species from `docs/rio-negro-freshwater-plan.md` and indexed in [freshwater/manifest.json](../assets/freshwater/manifest.json) (`17` GLBs total; packed `.blend` sources under `src/rendering/assets/splat-fish/blend/`, overrides & `reef-asset-v1` inspection JSONs under `src/rendering/assets/splat-fish/overrides/`, `600×400` Cycles WebP thumbnails under `public/fish-freshwater/`, and original studio lateral profiles under `docs/asset-evidence/aq218/originals/`):
  - **Natterer's twig catfish (*Farlowella nattereri*)**: `freshwater/natterers-twig-catfish.glb` (`build_fish_natterers_twig_catfish.py`, `9,008` tris, 11 joints, `natterers-twig-catfish.blend`, `public/fish-freshwater/natterers-twig-catfish.webp`).
  - **Checkerboard cichlid (*Dicrossus filamentosus*)**: `freshwater/checkerboard-cichlid.glb` (`build_fish_checkerboard_cichlid.py`, `8,320` tris, 11 joints, `checkerboard-cichlid.blend`, `public/fish-freshwater/checkerboard-cichlid.webp`).
  - **Barcelos / Rio Negro dwarf cichlid (*Apistogramma paucisquamis*)**: `freshwater/rio-negro-dwarf-cichlid.glb` (`build_fish_rio_negro_dwarf_cichlid.py`, `8,404` tris, 11 joints, `rio-negro-dwarf-cichlid.blend`, `public/fish-freshwater/rio-negro-dwarf-cichlid.webp`).
- **Habitat-aware procedural Web Audio (`src/lib/reef-audio.ts`)**: 100% synthesized via Web Audio API nodes and crossfaded noise buffers (zero external audio files); smoothly transitions between marine reef filtration/micro-bubbles and calm Rio Negro laminar stream & canopy water drips while remaining strictly off by default.

## Rio Negro *igapó* hardscape photorealism overhaul & flooded-forest depth — `AQ-228`

- **Upgraded `$0` original submerged wood kit & new distant flooded-forest silhouettes** authored in Blender 5.2.3 LTS (`src/rendering/modeling/build_rio_negro_hardscape.py`; packed native [rio-negro-hardscape-kit.blend](../assets/splat-fish/blend/rio-negro-hardscape-kit.blend) and `1024×1024` matte wet-bark PBR maps under `src/rendering/assets/splat-fish/blend/rio-negro-hardscape-textures/rn-driftwood-{albedo,normal,orm}.png`; overrides under `src/rendering/assets/splat-fish/overrides/`), updating [freshwater/manifest.json](../assets/freshwater/manifest.json) to `18` bundled GLBs total (`13` fish + `5` hardscape):
  - `freshwater/rn-buttress-root-left.glb`: `8,816` triangles, `4,537` vertices, `384,736` bytes — fluted *igapó* plank-buttress trunk, flared root collars, cracked weathered bark ridges, and multi-tier crooked secondary/tertiary twigs.
  - `freshwater/rn-galhada-branch-right.glb`: `6,478` triangles, `3,359` vertices, `330,328` bytes — crooked fallen rainforest crown with oval boughs, jagged snapped tips, and dense branching *galhada* limbs.
  - `freshwater/rn-surface-root-curtain.glb`: `8,370` triangles, `4,395` vertices, `389,780` bytes — 5 organic multi-depth aerial bank-root clumps cascading into fine wavy rootlets above the waterline.
  - `freshwater/rn-background-forest.glb`: `3,354` triangles, `1,747` vertices, `251,000` bytes — 5 distant flooded-forest *igapó* trunks, rear roots, and diagonal fallen boughs seated behind the main swim corridor (`castShadow = false`, non-pickable) to break up the back-wall horizon.
- **Runtime wet-bark tuning (`rio-negro-habitat.ts`, `aquarium.ts`)**: Clamped Rio Negro `envMapIntensity` to `<= 0.22` and enforced matte wet-bark roughness (`>= 0.72`) so marine PMREM specular reflections never cast a teal sheen onto submerged rainforest wood. Reef Tank and WebGL fallback remain untouched.

## Rio Negro *hojarasca* botanical floor kit & humic tannin motes — `AQ-229`

- **Upgraded `$0` original botanical floor kit (`freshwater/rn-leaf-litter-kit.glb` & `overrides/rn-leaf-litter-kit.glb`)** authored in Blender 5.2.3 LTS (`src/rendering/modeling/build_rio_negro_hardscape.py -- --leaves-only`, packed into [rio-negro-hardscape-kit.blend](../assets/splat-fish/blend/rio-negro-hardscape-kit.blend) with `1024×1024` pinnate leaf venation PBR maps `rn-leaves-{albedo,normal,orm}.png` and `512×512` waterworn gneiss pebble PBR maps `rn-pebble-{albedo,normal,orm}.png`):
  - **6 distinct instanced floor botanicals**: broad obovate *Terminalia catappa* leaf (`leaf_catappa_amber`), deeply curled mahogany rainforest leaf (`leaf_mahogany_curl`), slender willow-like riverbank leaf (`leaf_lanceolate_tan`), aged dark peat leaf (`leaf_peat_aged`), sculpted hollow fluted Amazonian *Cariniana* seed-pod cups with forked sunken twigs (`botanical_pod_cluster`), and smooth waterworn dark Rio Negro gneiss pebbles (`river_pebble_cluster`).
  - **Sunlit humic tannin motes (`rio-negro-habitat.ts`)**: Lightweight GPU-instanced suspended organic micro-flecks drifting gently through the golden blackwater beams (`RioNegroHumicMotes`, non-pickable, shadow-free, pauses cleanly under Pause/reduced-motion, disposes cleanly on habitat switch). Reef Tank and WebGL fallback remain untouched.

## Floating Amazon frogbit (*Limnobium laevigatum*) canopy rafts & trailing water roots — `AQ-231`

- **Original `$0` floating botanical canopy asset (`freshwater/rn-floating-frogbit.glb` & `overrides/rn-floating-frogbit.glb`)** authored in Blender 5.2.3 LTS (`src/rendering/modeling/build_rio_negro_hardscape.py -- --frogbit-only`, packed into [rio-negro-hardscape-kit.blend](../assets/splat-fish/blend/rio-negro-hardscape-kit.blend) with `512×512` backlit olive-jade leaf pad maps `rn-frogbit-leaf-{albedo,normal,orm}.png` and pale-ivory fibrous water-root maps `rn-frogbit-root-{albedo,normal,orm}.png`), updating [freshwater/manifest.json](../assets/freshwater/manifest.json) to `19` bundled GLBs total (`13` fish + `6` hardscape):
  - Two named primitives (`frogbit_rosette_pads` with 4 stolon-connected cordate floating rosettes + `frogbit_trailing_roots` with 20 undulating pale-ivory water roots and 70+ fine feathery barbules), mounted along the Rio Negro waterline margins in `rio-negro-habitat.ts` with laminar current sway, Pause/reduced-motion freeze, and zero picking/shadow interference. Reef Tank and WebGL fallback remain untouched.

## Rio Negro flooded-forest branches, submerged aquatic plants, and Wild Alenquer discus shoal — `AQ-237`

- **Original `$0` Blender 5.2.3 LTS hardscape & botanical assets** authored in `src/rendering/modeling/build_rio_negro_hardscape.py -- --branches-plants-only`, packed into [rio-negro-hardscape-kit.blend](../assets/splat-fish/blend/rio-negro-hardscape-kit.blend) (with `512×512` submerged aquatic foliage PBR maps `rn-aquatic-plant-{albedo,normal,orm}.png`), exported identically to `src/rendering/assets/freshwater/` and `src/rendering/assets/splat-fish/overrides/`, and indexed in [freshwater/manifest.json](../assets/freshwater/manifest.json) (`22` bundled GLBs total: `14` fish + `8` hardscape):
  - `freshwater/rn-igapo-branches.glb`: `6,508` triangles, `3,381` vertices, `333,840` bytes — intersecting slender vertical and diagonally-crossing flooded-forest branches, fine upper twig veils (`rn_igapo_vertical_branches`), and modular fallen sand-bed branches (`rn_fallen_sand_branch`), plus 18 additional curled dried leaves draped across upper-left and right-side twigs (`RioNegroDrapedBranchLeaves`).
  - `freshwater/rn-submerged-plants.glb`: `5,424` triangles, `3,555` vertices, `197,024` bytes — three rooted submerged Amazonian plant archetypes (`plant_chain_sword_tuft` dwarf chain-sword arching grass tufts, `plant_amazon_sword_rosette` broad-leaf *Echinodorus* rosettes, and `plant_vallisneria_ribbon` tall river-ribbon grass clusters) seated across the quartz sand floor and branch bases with gentle riverine sway and Pause/reduced-motion freeze.
  - Upgraded `freshwater/rn-floating-frogbit.glb`: `13,909` triangles, `7,895` vertices, `515,776` bytes — expanded 5-rosette sunlit floating frogbit canopy clusters (`7` desktop / `4` narrow rafts) with fuller backlit foliage and feathery trailing roots.
- **Wild Alenquer discus (*Symphysodon haraldi*, `alenquer-discus`)**: Original `$0` sculpted, 11-joint rigged, animated (`alenquer_discus_glide`), and studio-profile PBR-textured model authored in Blender 5.2.3 LTS (`src/rendering/modeling/build_fish_alenquer_discus.py`) from the project-original studio profile archived at `docs/asset-evidence/aq237/originals/alenquer-discus.png`. Ships identically at [freshwater/alenquer-discus.glb](../assets/freshwater/alenquer-discus.glb) and [overrides/alenquer-discus.glb](../assets/splat-fish/overrides/alenquer-discus.glb) (`8,108` triangles, `4,090` vertices, `693,472` bytes), packed native [alenquer-discus.blend](../assets/splat-fish/blend/alenquer-discus.blend), and orthographic `600×400` Cycles WebP thumbnail `public/fish-freshwater/alenquer-discus.webp` (`25,850` bytes), forming a vibrant 8-discus Rio Negro shoal (`3` Heckel discus + `5` Wild Alenquer discus) with bespoke WebGPU TSL shading and preserved WebGL compatibility.
