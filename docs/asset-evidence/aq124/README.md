# Reusing reef depth for light shafts

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-124, AQ-70.3, AQ-76
Owner: @root
Updated: 2026-12-12
Upstream: docs/photorealism-budgets.md, docs/asset-evidence/aq123/README.md
Downstream: src/rendering/scene/light-shafts.ts, src/rendering/scene/reef-fresh.ts
-->

## Matched views

Compared with `a4c9319`, the stationary camera skips 11 draws and 1,329,078 submitted triangles per Max frame. The depth pass caches only the live rock and explicitly rigid projecting colonies. Fish still update every frame. Sampling the nearer of the two depth textures preserves the light boundary at fish silhouettes. The cache adds a color attachment and depth texture at up to 1440 × 900 in the tested landscape view, about 9.9 MiB at four bytes each per pixel. Mesh geometry stays shared. No model, light quality, reflection cadence, ray count or resolution changed.

The [capture record](matched.json) stores PNG SHA-256 hashes, renderer counts and camera settings. After the look-dev bridge was ready, a frozen render at `/?lookdev=1&seed=24301&time=0.25&preset=full-scene&labels=off&reefQuality=max` produced these results. This fixed view uses 1× device pixels and refreshes shadows every frame.

| CSS viewport | Parent triangles | Updated triangles | Differing RGB pixels |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 7,670,785 | 6,341,707 | 0 |
| 402 × 874 | 7,670,809 | 6,341,731 | 0 |

The camera uses combined depth while moving. Once it settles the cache rebuilds, including after a viewport change, reef transform, replacement, visibility change or restored WebGL context. Tests also cover restoration after an interrupted render and ensure the cache never disposes the reef geometry.

## Active Max

The [initial development run](perf-before.json) and [second run](perf-after.json) measured medians of 100.1 and 116.6 ms. To check the difference, local production builds ran in parent, cached, cached, parent order on the same 24 GB Apple M4. Each used a fresh headless Chrome context, 1440 × 900 at 2×, `/?reefQuality=max`, and the five example links. The [production series](production.json) records 120 animation frame intervals per run after 20 warm-up frames. The runs measure the entire animated scene. They include fish simulation, labels, reflection updates and intermittent shadow draws. The 24 GB M3 MacBook Air has not been measured.

| Build in run order | Mean interval | Median interval | p95 |
| --- | ---: | ---: | ---: |
| Parent | 132.2 ms | 133.3 ms | 183.3 ms |
| Cached | 131.0 ms | 133.3 ms | 183.3 ms |
| Cached | 111.0 ms | 116.6 ms | 150.0 ms |
| Parent | 122.6 ms | 116.7 ms | 183.3 ms |

Both versions loaded the same 357,867,468 bytes in 30 GLBs, with all five links present and no browser errors or lost contexts. Mean interval across the two runs fell from 127.4 to 121.0 ms. The paired medians barely changed and the spread across runs exceeds the mean difference. The reduction in geometry work is reproducible. A sustained frame rate gain is still unproven.
