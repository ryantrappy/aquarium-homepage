# Reef lighting, growth and fish scale

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-125, AQ-126, AQ-127, AQ-128, AQ-129, AQ-130, AQ-131
Owner: @root
Updated: 2026-12-12
Upstream: docs/requirements.md, docs/photorealism-reference.md, docs/fish-scale-reference.md
Downstream: src/rendering/scene/reef-fresh.ts, src/rendering/scene/reef-growth.ts, src/rendering/scene/motion.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Matched local renders and runtime checks. Backlog controls acceptance.
> - **Summary**: Compare each change to the wide Reef Fresh scene and reproduce the lighting bake.

## Live rock comparison

The final change isolates the rock and rubble. Both captures below use the same lighting, camera, five fish and colony placements. The shader retains light and dark detail from the source texture and replaces its purple tint with umber, ochre, taupe and pale limestone. Small coralline patches remain.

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

## Reproduction and limits

Use the example configuration in Chrome at 1440 × 900 CSS pixels and device pixel ratio 1. Open `/?lookdev=1&seed=24301&time=0.25&preset=full-scene&labels=off&reefQuality=max`, await `window.__AQUARIUM_LOOKDEV__.ready()`, then call `renderFrozen()` on the same bridge. Switch to `reefQuality=standard` for the lighter delivery. The camera and seed remain fixed. Fish can move to a different starting position when the nearest safe water changes.

The user's standalone Blender study informed the scene. The web renderer shapes copies of the supplied geometry at assembly. It uses no screenshot backdrop or new external art. After changing the assembled geometry, run `node scripts/bake-reef-light.mjs` with Node, installed project dependencies and `uv`. It traces 36 directions from a 160 × 80 × 64 grid in Max reef coordinates. Check in `src/rendering/assets/reef-fresh/visibility.bin` with the geometry. Fish shadows and moving caustics remain live.

The [resized body measurements](runtime-fish-envelopes.json) were generated with `AQ58_ENVELOPE_REPORT="$PWD/docs/asset-evidence/reef-realism-20261212/runtime-fish-envelopes.json" npx vitest run src/rendering/scene/runtime-fish-envelope.test.ts`. The fitted blue tang still contacts the modular cave wall. The full turn required 16 shorter intervals to confirm clearance offline. The full clownfish flex envelope remains blocked in the modular host test. These cases do not certify all swimming paths.

Local checks passed for 1,155 tests, typecheck and production build. Pause and system reduced motion held identical frames, Resume advanced the scene, and both Services and Settings opened. Review covered the laptop browser view. Hardware performance, phone appearance and full animated body clearance still require separate verification.
