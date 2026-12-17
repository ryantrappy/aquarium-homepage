# Reef Fresh coral tissue and the clownfish host

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-82.1, AQ-70.11.8
Owner: @root
Updated: 2026-12-16
Upstream: docs/rendering.md, docs/requirements.md, docs/fish-behavior-design.md
Downstream: src/rendering/scene/reef-mesh-navigation.ts, src/rendering/scene/motion.ts, src/rendering/scene/reef-tentacles.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Local rendering and simulation measurements. Backlog controls acceptance.
> - **Summary**: The right-front anemone, measured clownfish route and live WebGPU checks.

## The rose bubble-tip anemone

The right-front animal beside the clam is the tank's configured clownfish host. Its source name includes both “Anemone” and “Goniopora”. The [host mapping](../../../src/rendering/scene/anemone-host.ts) and the [WebGPU model](../../../src/rendering/scene/reef-tentacles.ts) use it as an anemone. This is an aquarium pairing. The project's [host notes](../../fish-behavior-design.md) distinguish it from natural host records for ocellaris.

[Living bubble tips](https://commons.wikimedia.org/wiki/File:Entacmaea_quadricolor_%28Bubble_tip_anemone%29.jpg) swell below a short terminal point. [This close-up](https://commons.wikimedia.org/wiki/File:Entacmaea_quadricolor_276794107.jpg) shows fine pale streaks. Compare the [pink and green form](https://www.e-marineaquatics.co.uk/products/pink-green-rose-bubble-tip-anemone-entacmaea-quadricolor) with the larger exposed loops in the first revision. Crowding the tips over a folded disc and shading each bulb according to its neighbours gives a lower, more continuous canopy.

![Original host at 8a62881 on the left and the compact host from PR 89 on the right](host.webp)

![Intermediate long curled stems on the left and the revised 494-tip crown at one zoom step on the right](rose-revision.webp)

Both comparisons use the same camera on each side, reduced motion and the five example services. The first pair uses the overview and the second pair uses one zoom step. Each half is a native crop. The WebP files contain local browser renders only.

## Clownfish access

At `ddd1a9c`, all 26 route requests during a 90-second simulation starting from the five-service Max tank returned `target-blocked`. The resident already had permission to enter the soft tentacles. A corner of the tilted gold Turbinaria's transformed local bounding box obstructed the approach.

| Max measurement in world coordinates | Lowest Y | Frontmost Z |
|---|---:|---:|
| Transformed corners of the scroll's local box | −2.037 | −0.028 |
| Actual transformed scroll vertices | −1.797 | −0.339 |
| Clownfish target inside the anemone | −2.053 | −0.155 |

The old vertical gap was about 0.015, smaller than the 0.04 collision radius. The resident query now measures rotated colonies from their world vertices and includes the full motion margin. The generic fish query still blocks the anemone. A clear path back to the host takes precedence over a free-water escape when the resident is startled nearby. The [regression test](../../../src/rendering/scene/anemone-host.test.ts) loads the shipped Max rock, scroll, clam and host. It checks the blocked shelf, approach, movement across the crown, response to activation and pause.

![Production Max WebGPU at 12, 20 and 36 seconds with the ocellaris moving between the tentacles](host-visit.webp)

The production check ran in Chrome 159 on Apple M4 Metal with five example services, 1440 × 900 CSS pixels at 2× and a stationary camera. No fish positions or clocks were overridden. Sample the center of the YouTube fish link every quarter second for 45 seconds after the rendered canvas and link appear. The host region spans CSS x 853–1082 and y 630–782. The link entered it at 10.75 seconds on Max and 11 seconds on Standard, staying in it for all remaining samples. The images show the fish in the actual tissue. Each tier loaded 30 GLBs without browser errors. Two paused frames a second apart matched at all 5,184,000 pixels, and both fish resumed moving.

The screen test measures the visible approach. The mesh test checks the simulator's configured collision radius. A full animated-body clearance certification remains outside this check.
