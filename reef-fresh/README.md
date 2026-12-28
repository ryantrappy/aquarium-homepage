# `reef-fresh` — Standalone Photorealistic Live Rock & Coral Reef Structure

Brand-new 3D reef structure (live rock + 19 coral/clam colonies; no fish, no tank glass, no water volume, and no reuse of existing repository assets) built from scratch in **Blender 5.2.3 LTS** with **Cycles Metal GPU**, `AgX` color management, and OpenImageDenoise, matching the reef composition and species layout of [`docs/more-realistic-reef-guide.png`](../docs/more-realistic-reef-guide.png).

## Directory Layout
- `scripts/common.py` — Blender 5.2 scene, Cycles Metal GPU, shader, voxel-remesh, and mesh-snap utilities.
- `scripts/gen_textures.py` — Generates seamless periodic `caustics_gobo.png` (`1024×1024`), weathered calcified fluted clam shell maps (`tex_tridacna_shell.png` & `tex_tridacna_shell_bump.png`, `1024×1024`), plus fallback procedural textures into `textures/`.
- `scripts/derive_pbr_maps.py` — Standardizes macro albedo textures to `1024×1024` and derives high-pass height/bump maps (`tex_liverock_coralline`, `tex_acan_polyp`, `tex_acan_flesh`, `tex_acan_red_smooth`, `tex_acan_green_brain`, `tex_acan_red_rosette`, `tex_acan_green_rosette`, `tex_tridacna_mantle`, `tex_tridacna_mantle_v2`, `tex_tridacna_mantle_v3`, `tex_montipora_plate`, `tex_green_cushion`, `tex_hammer_flesh`) into `textures/`.
- `scripts/build_liverock.py` — Builds `Reef_LiveRock` (`Reef_LiveRock_Main`, 179,460 verts + `Reef_LiveRock_Rubble`, 8,988 verts) with voxel-remeshed Left Peak (cleared cleanly behind `Coral_03`), sealed left overhang, sturdy broadened Center Arch bridge, widened low pedestal under `Coral_14`, connected stepped Right Island terrace, recessed front boulders clearing `Coral_05`/`Coral_06`, angular karst limestone rubble (cleared outside `Coral_17`), stacked 3D `DISPLACE` crags/cavities, and mottled rose-magenta/burgundy coralline plates over warm aragonite limestone with Voronoi pitted micro-pores and submerged Fresnel (`IOR = 1.18`).
- `scripts/build_corals_sps.py` — Builds 9 SPS/encrusting colonies: 7 matte porous corallite-encrusted branching Acropora colonies (`Coral_01`, `Coral_02`, `Coral_07`, `Coral_10`, `Coral_12`, `Coral_15`, `Coral_18`) with flared encrusting holdfast bases, species-separated hues (including open airy golden-chartreuse fingers on `Coral_10`), corallite socket cavity darkening, and open branching; `Coral_03_Montipora_Plate_Left` (single scalloped brick-rose saucer with concentric rings, micro-polyp speckling, delicate organic pale calcifying outer lip, and gradual fluted underside chalice support coning); and `Coral_13_Green_Cushion_RightMid` (deep chlorophyll-emerald velvety dome of 6,200 plush short micro-florets cleanly separated from `Coral_16`).
- `scripts/build_corals_lps.py` — Builds 4 hero LPS colonies with submerged optics (`IOR = 1.08–1.09`): `Coral_04_Torch_Euphyllia_Left` (720 smooth curving translucent/SSS tentacles with drooping perimeter skirt hiding basal stalks and right-side guard clearing `Coral_05`, grading from warm golden-amber stalks to emerald and soft mint tips), `Coral_05_Hammer_LPS_LeftFront` (10-lobe overhanging fleshy golden-olive & seafoam-jade pillow rosette colony with zero-seam planar polar UVs, pixel-locked 3D geometric displacement from `tex_acan_green_rosette_bump.png`, and `1024×1024` photographic macro PBR shading), `Coral_06_Acanthastrea_Cluster` (6-head stepped cascading fiery coral-red & icy-cyan radial-veined fleshy pillow rosette colony with recessed stony bases, zero-seam planar polar UVs, pixel-locked 3D geometric displacement from `tex_acan_red_rosette_bump.png`, and `1024×1024` photographic macro PBR shading), and `Coral_14_Anemone_Goniopora_RightFront` (1,100 constant-arc-length S-curved translucent/SSS dusty coral-salmon tendrils with drooping base-hiding lower skirt).
- `scripts/build_corals_soft_clam.py` — Builds 6 soft/clam colonies: 5 densely packed 3D Zoanthid cushions (`Coral_08`, `Coral_09`, `Coral_11`, `Coral_16`, `Coral_19`) with uniform-disk rock snapping, clean arch separation (`Coral_09` vs `Coral_11`), elevated `Coral_16` behind the clam, plush upward-curling lashes, 3D noise `zoa_zone` breakup, micro-bump, and per-polyp hue/value variation, plus `Coral_17_Tridacna_Clam_RightFront` (deeply fluted calcified bivalve shell with pixel-locked stepped papery parchment-ivory/umber scute shelves mapped to `tex_tridacna_shell.png`, supple billowing velvety royal-indigo/plum/sapphire mantle draping in sinuous scalloped waves with zero-stretch isotropic `6×` arc-length UVs mapped to `tex_tridacna_mantle_v3.png`, crisp ringed ocelli necklace along a glowing electric-cyan hairline rim, narrow central gape with beaded incurrent slit & translucent excurrent chimney, and zero shell or rock clipping).
- `scripts/assemble_and_render.py` — Assembles `Reef_LiveRock`, `Reef_Corals`, and `Render_Studio` (sand, underwater backdrop, widened full-tank overhead 14000K caustic LED + actinic blue LEDs + diffuse-only aquatic sand-bounce fill, cameras), saves packed `blend/reef_master.blend` (15 packed textures), renders views (`--mode preview|final`), and exports reef-only `exports/reef_structure.glb`.
- `scripts/compare_render.py` — Generates `renders/reef_comparison.png`, `renders/reef_overlay.png`, and `renders/reef_crop_compare.png` against the cropped reference guide.
- `scripts/export_individual_corals.py` — Exports all 19 coral/clam colonies from `blend/reef_master.blend` (leaving the whole reef untouched) as standalone bottom-centered assets into `blend/corals/*.blend` (packed full Cycles shaders) and `exports/corals/*.glb` (glTF 2.0 standard PBR with baked/packed textures, tangent-space normal maps, self-only AO vertex colors, and `TEXCOORD_1` / `MotionUV` GPU sway channels on all 11 movable species), writes `exports/corals/manifest.json`, and renders the GLB verification sheets `renders/corals_catalog_sheet.png` and `renders/corals_motion_weights.png`.

## Deliverables
- `blend/reef_master.blend` — Packed master Blender scene (15 packed textures, `83,148,194` bytes).
- `exports/reef_structure.glb` — Reef-only GLB (`Reef_LiveRock` + `Reef_Corals`, 21 exported meshes, `104,582,504` bytes, excluding `Render_Studio`).
- `exports/corals/*.glb` & `exports/corals/manifest.json` — 19 standalone bottom-centered glTF 2.0 coral/clam assets (`Coral_01`–`Coral_19`) with baked/packed PBR textures, normal maps, self-only AO vertex colors, `TEXCOORD_1` GPU sway weights/phases on all 11 movable corals, dimensions, and original `reef_world_pivot` coordinates.
- `blend/corals/*.blend` — 19 standalone bottom-centered packed Blender coral/clam assets preserving full original Cycles shaders and `MotionUV` layers.
- `renders/corals_catalog_sheet.png` (`1800×1200`) & `renders/corals_motion_weights.png` (`1600×960`) — Verification sheets rendered by re-importing all standalone `.glb` files into clean scenes (full PBR catalog + false-color `TEXCOORD_1.x` sway-weight audit).
- `renders/reef_hero_match.png` (`1738×626`), `renders/reef_comparison.png` (`1738×1258`), `renders/reef_overlay.png` (`1738×626`), and `renders/reef_crop_compare.png` (`1126×1058`).
- `renders/reef_angle_left34.png`, `renders/reef_angle_right34.png`, `renders/reef_closeup_left.png`, `renders/reef_closeup_right.png` (`1280×720`).
- [Archived comparison sequence](https://github.com/ryantrappy/aquarium-homepage/tree/0908f95d2a87a08156a59c98831a060cf74ce5d2/reef-fresh/renders) — Ten earlier numbered renders remain available in Git history. Use `renders/reef_comparison.png` for the current comparison.

## Reproduce
```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python reef-fresh/scripts/gen_textures.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python reef-fresh/scripts/derive_pbr_maps.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python reef-fresh/scripts/assemble_and_render.py -- --mode final
/Applications/Blender.app/Contents/MacOS/Blender --background --python reef-fresh/scripts/compare_render.py
/Applications/Blender.app/Contents/MacOS/Blender --background --python reef-fresh/scripts/export_individual_corals.py
```

## Three.js GPU Sway Integration (`TEXCOORD_1` / `uv1`)
All 11 movable standalone `.glb` assets (`Coral_04`, `Coral_05`, `Coral_06`, `Coral_08`, `Coral_09`, `Coral_11`, `Coral_13`, `Coral_14`, `Coral_16`, `Coral_17`, `Coral_19`) pack per-vertex motion data into standard glTF **`TEXCOORD_1`** (`geometry.attributes.uv1` in Three.js r152+):
- `uv1.x` = `sway_weight` (`0.0` rigidly anchored stalk base / clam shell / stony base → `1.0` free tentacle tip / zoanthid lash tip / ruffled clam mantle rim).
- `uv1.y` = `phase` (`0.0..1.0`, unique per tentacle / polyp / rosette head / continuous 360° clam mantle wave).

Each entry's `motion` block in `exports/corals/manifest.json` supplies calibrated defaults (`type`, `amplitude_m`, `speed`, `wave_freq`, `vertical_ratio`, `flex_power`) for a lightweight `material.onBeforeCompile` vertex shader:
```glsl
// Vertex shader injection inside #include <begin_vertex>
float flex = pow(uv1.x, uFlexPower);
float ph   = uv1.y * 6.2831853;
vec3 wp    = (modelMatrix * vec4(transformed, 1.0)).xyz;
float w1   = sin(uTime * uSpeed + wp.x * uWaveFreq + ph);
float w2   = cos(uTime * (uSpeed * 0.73) + wp.z * (uWaveFreq * 1.15) + ph * 1.7);
// For flesh_pulse, displace gently along normal; for tentacle_sway / zoa_flutter / mantle_ripple, drift with current
vec3 sway  = vec3(w1, (w1 * 0.5 + w2 * 0.5) * uVerticalRatio, w2 * 0.72) * (uAmplitude * flex);
transformed += sway;
```
