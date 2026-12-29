# Contract-Validated 3D Reef Fish Assets (`reef-asset-v1`)

> **Maintenance status (`AQ-204`):** Superseded legacy 7-bone `fish-*.glb` duplicates (`7.9 MiB`) and unreferenced `download_testing/` + `download_testing_copies/` archives (`28.8 MiB`, including the `CC-BY-NC-4.0`-flagged testing source) have been pruned. `manifest.json` and its paired `fish-*-inspection.json` reports now track the six active **$0** project-original 11-bone studio-profile production GLBs (`ocellaris-clownfish.glb`, `yellow-tang.glb`, `blue-tang.glb`, `royal-gramma.glb`, `banggai-cardinalfish.glb`, `mandarin-dragonet.glb`), alongside `runtimeSuppliedAssets` (`snowflake-moray-eel.glb`).

## Packaged Fish Inventory (`manifest.json`)

| Asset ID | `fishSpeciesId` (`src/lib/fish.ts`) | File | Species | Rig Archetype (`docs/reef-fish-roster.md`) | Animation Clip | Tris |
| --- | --- | --- | --- | --- | --- | ---: |
| `fish-ocellaris-clownfish` | `ocellaris-clownfish` | `ocellaris-clownfish.glb` | *Amphiprion ocellaris* (Ocellaris Clownfish) | `subcarangiform_schooler` | `clownfish_subcarangiform_swim` | 8,696 |
| `fish-yellow-tang` | `yellow-tang` | `yellow-tang.glb` | *Zebrasoma flavescens* (Yellow Tang) | `labriform_rigid_disc` | `yellow_tang_labriform_swim` | 7,816 |
| `fish-blue-tang` | `blue-tang` | `blue-tang.glb` | *Paracanthurus hepatus* (Regal Blue Tang) | `labriform_cruiser` | `blue_tang_labriform_swim` | 8,228 |
| `fish-royal-gramma` | `royal-gramma` | `royal-gramma.glb` | *Gramma loreto* (Royal Gramma) | `subcarangiform_schooler` | `royal_gramma_subcarangiform_swim` | 6,012 |
| `fish-banggai-cardinalfish` | `banggai-cardinalfish` | `banggai-cardinalfish.glb` | *Pterapogon kauderni* (Banggai Cardinalfish) | `banner_hoverer` | `banggai_banner_hover_swim` | 6,632 |
| `fish-mandarin-dragonet` | `mandarin-dragonet` | `mandarin-dragonet.glb` | *Synchiropus splendidus* (Mandarin Dragonet) | `benthic_percher_dragonet` | `mandarin_dragonet_hover_swim` | 10,028 |

## Verification

```bash
node scripts/check-reef-asset-manifests.mjs
node scripts/verify-fish-clip-player.mjs --runtime
```
