# Foreground and soft coral comparison

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.11
Owner: @root
Updated: 2026-12-02
Upstream: docs/coral-blender-modeling-plan.md, docs/more-realistic-reef-guide.png
Downstream: AQ-70.11, AQ-70.13
-->

Eleven revised colonies and one new Ricordea are installed in the default reef. All twelve use original Blender geometry and packed textures. The [goal image](../../../more-realistic-reef-guide.png) guides both the colony silhouettes and their appearance from the front of the tank.

![The twelve revised and new colonies under neutral light](colony-gallery.jpg)

## Matched views

| View | Before | After |
|---|---|---|
| Default aquarium | [Full tank](baseline-full-scene.jpg) | [Full tank](final-full-scene.jpg) |
| Left foreground | [Close-up](baseline-coral-macro.jpg) | [Close-up](final-coral-macro.jpg) |
| Renderer and asset measurements | [Baseline](baseline.json) | [Revised](final.json) |

Both aquarium captures use the same camera preset, 1440 × 900 viewport, pixel ratio 1, seed 24301, 29 inhabitants and simulation time of 7 seconds. The baseline is the default scene at `87993bd`. The neutral-light pairs use a common camera framing within each species and show the packed Blender sources. The baseline aquarium used the same generic anemone at both mounts. The anemones in the studio comparison show the older rose and sunburst source variants. [Fleshy colonies and Ricordea](fleshy-colonies.jpg) · [Zoanthids, Goniopora and hammer](polyp-colonies.jpg) · [Anemones, birdsnest and Xenia](branching-and-soft.jpg)

## Model review

| Colony | Visible change | Exported triangles |
|---|---|---:|
| Orange Acan | Nineteen unequal, inflated heads with recessed mouths and pale radial folds. The older heads meet along compressed seams. | 20,480 |
| Lobophyllia | Wide, elongated oral valleys run between inflated lobes. Transverse folds cross the shared walls. | 24,000 |
| Diploria | Forked channels wind around the dome between paired ridges. | 24,000 |
| Ricordea | Four uneven blue and seafoam mushroom discs carry fleshy vesicles around recessed mouths. | 28,416 |
| Zoanthid mat | Unequal orange discs sit at different heights and opening angles over a shared mat. | 28,452 |
| Palythoa | Cupped teal oral discs have a short fringe and cluster at different stages of opening. | 27,812 |
| Goniopora | Extended polyps reach different heights. Each open crown carries 24 rounded fingers around its oral disc. | 27,728 |
| Anchor hammer | Shortened, unevenly spaced tentacles carry curved crescent tips that overlap across the crown. | 25,796 |
| Rose bubble-tip | A rose crown mixes tapered shafts with swollen tips. A directional sweep opens gaps along its outer edge. | 26,192 |
| Sunburst bubble-tip | Peach and amber tentacles sweep over a lower crown. Tip inflation varies from one tentacle to the next. | 27,120 |
| Pink birdsnest | Successive crooked forks narrow toward growing points and leave small windows through the thicket. | 18,600 |
| Xenia | Thirty-seven staggered heads on slim stalks carry eight feathered arms each. Open and folded heads break up the crown. | 23,020 |

The macro view separates the Acan’s pale ribs, Lobophyllia’s broad folds and Diploria’s narrow channels at the same distance. Four low-growing Ricordea groups occupy sampled rock faces across the two islands, and a fifth sits on the right apron. The birdsnest sits back from the left host approach. In the overview, the bright rock faces still leave a wide band of exposed substrate below the colonies, and some foreground bases have a conspicuous lower edge. The reference has deeper shadows and more continuous coral cover around its ledges.

## Verification

The browser resolved all twelve production model hashes at both camera positions, with zero pending assets, failed assets or unresolved fish. The production build and typecheck passed. The full test run passed 1,089 of 1,091 tests. Two existing Pocillopora source and repackage checks still fail against the separate local compressed Blender file.

The full view rose from 641 to 656 draw calls and from 10.41 to 11.04 million rendered triangles. In this headless laptop capture, the 95th-percentile frame interval measured 200.1 ms before and 183.3 ms after. These samples are limited to this capture environment. Whole-reef frame-time acceptance remains open.
