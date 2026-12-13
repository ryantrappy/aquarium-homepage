# Reef lighting, growth and fish scale

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-125, AQ-126, AQ-127, AQ-128, AQ-129, AQ-130, AQ-131, AQ-132, AQ-133
Owner: @root
Updated: 2026-12-12
Upstream: docs/requirements.md, docs/photorealism-reference.md, docs/fish-scale-reference.md
Downstream: src/rendering/scene/reef-fresh.ts, src/rendering/scene/reef-growth.ts, src/rendering/scene/motion.ts, src/rendering/scene/reef-overview.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Matched local renders and runtime checks. Backlog controls acceptance.
> - **Summary**: Compare each change to the wide Reef Fresh scene and reproduce the lighting and face visibility bakes.

## Live rock comparison

The color change isolates the rock and rubble. Both captures below use the same lighting, camera, five fish and colony placements. The shader retains light and dark detail from the source texture and replaces its purple tint with umber, ochre, taupe and pale limestone. Small coralline patches remain.

| [Before the color change](6.png) | [After the color change](7.png) |
| --- | --- |
| ![Dark violet rock under the arch](6.png) | ![Brown mineral patches and paler ridges](7.png) |

The center arch sample (x 643–772, y 502–541, top-left origin) went from a median sRGB triplet of (3, 10, 22) to (43, 33, 23). The [Standard view](standard.png) measured (44, 33, 23). The color adjustment applies only to the rock and rubble. The blue tang sample (x 665–751, y 232–296) and sand sample (x 729–831, y 808–867) matched pixel for pixel across the two Max captures.

## Step-by-step review

| View | Change to inspect |
| --- | --- |
| [Starting point](0.png) | Performance branch at `e1d761b` |
| [AQ-125](1.png) | Compare the light above the bridge with the contact shadows under the shelves. |
| [AQ-126](2.png) | Surface pores use the bundled CC0 Coral Ground 02 intensity, ambient occlusion and height channels. |
| [AQ-127](3.png) | Follow the tapered tentacles, rounded tips and curved silhouettes on both sides of the arch. |
| [AQ-128](4.png) | Look for overlapping Montipora plates, asymmetric branches, six small rock-mounted polyp patches and partly buried rubble. |
| [AQ-129](5.png) | The rear glow falls off toward the edges and the sand catches broader moving caustics with softer shadows. |
| [AQ-130](6.png) | Fish share a 25% smaller world scale. The original navigation clearances and minimum link dimensions remain. |
| [AQ-131](7.png) | Compare the arch, side walls and rubble with the step immediately above. |

[Configured schools](school.png) shows the fish step before the color change. A browser-only configuration replaced the first two example species with chromis and anthias. Six chromis and four anthias occupied separate depth planes. Three solitary fish brought the count to 13. The five service links remained the only interactive fish. The default roster was unchanged. Upper-water groups can pass behind the arch while the royal gramma can use the lower opening.

## Max overview performance

AQ-132 skips hidden faces on eight rigid colonies in the default wide view. Each colony gets its own 2048 × 2048 depth grid during the bake. A face can be skipped only when a closer sheet covers every cell it touches, with padding around cell edges. Gaps, open edges and near ties keep the face. The Max browser downloads a 51.82 kB gzipped module and builds a second index for these draws. Zoom, reflections, shadows and picking retain the original index. Missing or stale masks fall back to the full mesh.

Local production builds at `4ea4282` and AQ-132 ran in headless Chrome with ANGLE Metal on a 24 GB Apple M4. The five example services used `/?reefQuality=max` at 1440 × 900 and 2×. [Results and frame intervals](max-performance.json) include WebGL counts from 81 animated frames per build. The table reports triangles per update, combining the shadow map and both blur draws and grouping both side mirrors.

| Pass | Buffer | Before | AQ-132 |
| --- | --- | ---: | ---: |
| Main | 2880 × 1800 | 3,356,670 | 2,690,633 |
| Shadow | 2048 × 2048 | 3,342,751 | 3,342,751 |
| Side mirrors | 256 × 384 each | 4 | 4 |
| Light shaft depth | 1440 × 900 | 68,091 | 68,091 |

A separate diagnostic suppressed one group of WebGL draws at a time on the baseline. Each group had 12 warm-up frames and 72 measurements. Full runs averaged 40.5 and 41.0 ms. Skipping shadows gave 41.0 ms, mirrors 41.7 ms, the main scene 16.7 ms and just its coral draws 21.3 ms. These whole-frame intervals include CPU work and scheduling. They identify coral rendering as a useful target but cannot isolate GPU time per pass.

For the timing runs, launch a fresh Chrome context with GPU acceleration for each build in the order below. Wait for the rendered canvas and all five links. Discard 24 animation frames, then record 180 consecutive requestAnimationFrame intervals without WebGL instrumentation.

| Build | Mean | Median | p95 |
| --- | ---: | ---: | ---: |
| Before | 41.0 ms | 33.4 ms | 50.1 ms |
| AQ-132 | 38.6 ms | 33.4 ms | 50.0 ms |
| AQ-132 | 37.4 ms | 33.4 ms | 50.0 ms |
| Before | 41.2 ms | 33.4 ms | 50.1 ms |

Main geometry fell by 666,037 triangles per frame (19.8%). Mean frame interval fell from 41.1 to 38.0 ms. Median and p95 barely changed. Both builds missed 16.7 ms. The native M3 Air target remains untested.

The frozen Max and Standard PNGs matched byte for byte at 1×. In production at 2× with reduced motion, the reef matched with service labels hidden. Full screenshots matched after Zoom in and Reset view. At startup some label offsets varied by up to 2.5 CSS pixels depending on load order. Reversing build order reversed which frame had the offset. All five links remained available.

## Blender backups

AQ-133 merged `main` at `c4a9530` into the Reef Fresh branch. The active Blender sources, override GLBs, runtime models and registries match `0f05921`. These four copies in [the Blender source directory](../../../src/rendering/assets/splat-fish/blend/) preserve the files from `main` under new names. Each Git blob matched its original. A separate Blender process reopened each file with one mesh and all listed textures packed. The branches had identical Sinularia sources.

| Archived source | Packed images | Original Git blob |
| --- | ---: | --- |
| `lyretail-anthias_bak.blend` | 3 | `92daad70bb7f97169967d118194f8073a9476318` |
| `reef-pocillopora-cauliflower-bush_bak.blend` | 3 | `f87c5ac9dc3406704c7ffd93d88578745f123f2a` |
| `reef-seriatopora-pink-birdsnest_bak.blend` | 3 | `f5ed8813773992a019de8c61dc2da2109714c186` |
| `reef-xenia-pulsing-plume_bak.blend` | 6 | `82a5df942d5e0db6c8bc8514012dbadbf873058c` |

The default renderer retains the newer lighting, camera, rock and coral work. The legacy development view (`?reef=legacy`) uses the scanned sand and measured blenny perches from `main`. The animation bounds combine the shortest-arc calculation with support for multiple mesh primitives. After integration, the 1× Max and Standard captures, the 2× reef without labels and the 2× zoom and reset captures matched the AQ-132 hashes above.

## Reproduction and limits

Use the example configuration in Chrome at 1440 × 900 CSS pixels and device pixel ratio 1. Open `/?lookdev=1&seed=24301&time=0.25&preset=full-scene&labels=off&reefQuality=max`, await `window.__AQUARIUM_LOOKDEV__.ready()`, then call `renderFrozen()` on the same bridge. Switch to `reefQuality=standard` for the lighter delivery. The camera and seed remain fixed. Fish can move to a different starting position when the nearest safe water changes.

The user's standalone Blender study informed the scene. The web renderer shapes copies of the supplied geometry at assembly. It uses no screenshot backdrop or new external art. After changing the assembled geometry, run `node scripts/bake-reef-light.mjs` with Node, installed project dependencies and `uv`. It traces 36 directions from a 160 × 80 × 64 grid in Max reef coordinates. Check in both `visibility.bin` and `overview.json` under `src/rendering/assets/reef-fresh/` with the geometry. Rebuild the masks after changing the default camera position as well. Run `npx vitest run src/rendering/scene/reef-overview.test.ts` to verify the current Max geometry and placement. Fish shadows and moving caustics remain live.

The [resized body measurements](runtime-fish-envelopes.json) were generated with `AQ58_ENVELOPE_REPORT="$PWD/docs/asset-evidence/reef-realism-20261212/runtime-fish-envelopes.json" npx vitest run src/rendering/scene/runtime-fish-envelope.test.ts`. The fitted blue tang still contacts the modular cave wall. The full turn required 16 shorter intervals to confirm clearance offline. The full clownfish flex envelope remains blocked in the modular host test. These cases do not certify all swimming paths.

Local checks passed for 1,169 tests, typecheck and production build. Pause and system reduced motion held identical frames, Resume advanced the scene, and both Services and Settings opened. Review covered the laptop browser view. Native M3 Air performance, phone appearance and full animated body clearance still require separate verification.
