---
id: AQ-114
title: >-
  Overhaul Snowflake Moray Eel model from procedural sock-puppet to anatomical
  Echidna nebulosa sculpt
status: Done
assignee:
  - '@root'
created_date: '2026-12-09 04:43'
updated_date: '2026-12-09 05:08'
labels:
  - neon_investigations
  - modeling
dependencies: []
priority: high
type: enhancement
ordinal: 150000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The current procedural lofted Snowflake Moray Eel (`src/rendering/modeling/build_snowflake_moray_eel.py` -> `src/rendering/assets/fish/snowflake-moray-eel.glb`) still reads like a sock puppet: a circular tube loft with a rigid hinged lower-jaw tray bolted underneath, pinched snout pole seams, surface-mounted sphere eyes, pipe-like nostrils, and stretched cylindrical UVs.

### Overhaul Plan
1. **Anatomical Blender sculpt & quad retopology (replace sine-tube loft):** Author a true *Echidna nebulosa* forebody in `src/rendering/assets/splat-fish/blend/snowflake-moray-eel.blend` guided by real lateral, dorsal, and 3/4 species references:
   - **Continuous organic mouth & jaw corner:** Sculpt muscular adductor cheeks, a curved sinuous moray gape line ending behind the eye, fleshy wrinkled lips, and a continuous skin hinge at the jaw corner so buccal breathing stretches living skin instead of exposing a disconnected bottom tray.
   - **True cranial anatomy:** Blunt steeply sloping forehead, prominent supraorbital brow ridges with deeply inset dark-rimmed orbital sockets, recessed layered eye (iris + black pupil + glossy corneal lens), delicate short flanged yellow-tipped anterior nasal tubules near the lip, and subtle posterior nasal pores.
   - **Compressed eel trunk & fleshy dorsal crest:** Laterally compressed muscular ovoid cross-section (not a round cylinder) with an organic continuous fleshy dorsal fin ridge arising behind the occiput.
2. **Seam-free Cycles PBR bake (zero cylindrical snout stretching):** Clean seam-guided UV unwrap (ventral seam, high texel density on head/snout), bake multi-layer 3D procedural/hand-tuned *Echidna nebulosa* markings (creamy ivory base, two alternating rows of dendritic charcoal-black snowflake rosettes with warm ochre-yellow starry centers, fine dark freckling over cheeks/snout, moist dark-pink oral interior, blunt pebble molariform teeth), organic wet-mucus roughness (`0.36-0.48`, `0.03` glossy cornea), and dermal fold/gill-pore normal maps (`768x768` BaseColor + `512x512` Normal/ORM, `<= 1.5 MiB`).
3. **Natural `crevice_idle` animation & contract preservation:** Keep exact runtime contracts (`head` bone bind position `(0, 0, 1.56)`, bounds `z = 0..2.0056` within `SNOWFLAKE_MORAY_CAVE_COLLISION_RADIUS_M`, clip `crevice_idle` tracking `probe`, `body_mid`, `neck`, `head`, `jaw`), with smooth serpentine breathing sway, alert head peeking, and subtle natural buccal pumping.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Jaw corners, lips, and inner mouth cavity form a continuous anatomical sculpt with zero sock-puppet tray gap or pinched snout pole seams
- [x] #2 Snowflake rosette pattern, snout freckling, recessed amber eyes, delicate yellow nasal tubules, and fleshy dorsal crest look photorealistic in Cycles close-ups (3/4, side, front) and in live right-cave browser captures at 1440x900
- [x] #3 Preserves head bone at (0, 0, 1.56), z-extent 0..2.0056, crevice_idle 5-bone tracks, and <= 1.5 MiB size; passes fish-scale.test.ts, moray-residence.test.ts, reef-fresh.test.ts, and budgets.test.ts
- [x] #4 Packed .blend, exported .glb, budgets.ts exception hash, and src/rendering/assets/fish/manifest.json are synced and committed
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Inspect authentic Echidna nebulosa proportions (public/fish/snowflake-moray-eel.webp) and design a true continuous anatomical Blender sculpt/subsurf+remesh/quad-retopology workflow in build_snowflake_moray_eel.py (no separate jaw tray bolted to a round tube!).
2. Build a single continuous manifold moray mesh with recessed inner pharyngeal oral cavity, curved sinuous moray jaw corners ending behind the eye, fleshy lips, muscular laterally-compressed ribbon trunk & continuous undulating dorsal fin ridge, deeply inset eye sockets with separate layered cornea/iris eyeballs, delicate flanged yellow-tipped anterior nasal tubules, subtle posterior nasal pores, and subtle blunt pebble teeth embedded along the inner dental arcade.
3. Unwrap cleanly with seam-guided Blender UV projection (ventral seam, high texel density on head/snout, zero cylindrical pole pinching) and bake a multi-layer 3D procedural Cycles shader (creamy ivory base, dendritic charcoal-black snowflake rosettes with warm ochre-gold starry cores, dense dark freckling across snout/cheeks, dark oral rim, moist rose-maroon pharyngeal throat, wet-mucus roughness 0.36-0.48, glossy 0.03 cornea, dermal fold/gill-pore normals) into 768x768 BaseColor + 512x512 Normal/ORM (<= 1.5 MiB).
4. Rig with exact 5-bone armature (head bind at (0, 0, 1.56)), smooth organic skin weights across the continuous jaw corner, and natural crevice_idle serpentine breathing/peeking/buccal-pumping animation.
5. Inspect Cycles 3/4, side, and front-head close-up renders (iterate until zero sock-puppet artifacts remain), sync fish-scale.ts, budgets.ts, and manifest.json, verify automated tests and live 1440x900 right-cave browser capture, finalize AQ-114, and commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Built and verified anatomical Echidna nebulosa sculpt across 5 Cycles studio iterations (eel_new_{3quarter,side,closeup,front}.png) and live 1440x900 browser right-cave closeup (final_step_197.png, step_195.png). Final GLB: 949,948 B (<= 1.5 MiB), 12,780 tris, sha256 fc3d32ebc11f2cf8613e56ff56f7104535526d8ca62e553a0020bf2485743cfe, z bounds [6.7e-7, 2.0056], head bind @(0,0,1.56), crevice_idle clip. Verified npm run typecheck, 39/39 tests (fish-scale, moray-residence, reef-fresh, budgets), npm run build, and live 1440x900 browser capture with 0 console/network errors.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Overhauled Snowflake Moray Eel (src/rendering/assets/fish/snowflake-moray-eel.glb) from a lofted tube + bolted jaw tray into a single continuous Boolean-carved, voxel-remeshed anatomical Echidna nebulosa sculpt with sleek tapered snout, recessed golden-amber eyes, perched snout-tip yellow nasal tubules, ray-casted embedded pebble teeth, seam-free Cycles 3D object-space PBR bake (768px BaseColor + 512px Normal/ORM with baked cavity AO), and smooth skin-hinged crevice_idle buccal respiration. Saved packed .blend, synced bounds/manifest/budget hash, verified 39/39 unit tests + typecheck + build + live 1440x900 browser closeup.
<!-- SECTION:FINAL_SUMMARY:END -->
