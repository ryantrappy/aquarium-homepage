---
id: AQ-114
title: >-
  Overhaul Snowflake Moray Eel model from procedural sock-puppet to anatomical
  Echidna nebulosa sculpt
status: To Do
assignee:
  - '@Sol'
created_date: '2026-12-09 04:43'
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
- [ ] #1 Jaw corners, lips, and inner mouth cavity form a continuous anatomical sculpt with zero sock-puppet tray gap or pinched snout pole seams
- [ ] #2 Snowflake rosette pattern, snout freckling, recessed amber eyes, delicate yellow nasal tubules, and fleshy dorsal crest look photorealistic in Cycles close-ups (3/4, side, front) and in live right-cave browser captures at 1440x900
- [ ] #3 Preserves head bone at (0, 0, 1.56), z-extent 0..2.0056, crevice_idle 5-bone tracks, and <= 1.5 MiB size; passes fish-scale.test.ts, moray-residence.test.ts, reef-fresh.test.ts, and budgets.test.ts
- [ ] #4 Packed .blend, exported .glb, budgets.ts exception hash, and src/rendering/assets/fish/manifest.json are synced and committed
<!-- AC:END -->
