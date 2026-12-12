# Max showcase delivery and frame cost

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-123, AQ-70.3, AQ-76
Owner: @root
Updated: 2026-12-12
Upstream: docs/photorealism-budgets.md
Downstream: src/rendering/assets/budgets.ts, src/rendering/scene/aquarium.ts
-->

[Max production screenshot](production-max.png) shows the 1440 × 900 CSS viewport at 2× resolution. The full build loaded 30 GLBs with five example service links. The browser reported no failed requests or lost WebGL context.

## What the machine could verify

Local Apple M4, 24 GB unified memory, headless Chrome using ANGLE Metal. The target remains a 24 GB M3 MacBook Air. The [Max budget](../../photorealism-budgets.md#2-download-budgets) is provisional. The tests exercised the shipped 341.29 MiB scene, well below the 1 GiB allowance. Neither the upper allowance nor sustained M3 Air performance has been demonstrated. Shipping more detail requires a new measurement. The current bottleneck is frame delivery.

| Active Max at 2× | Time until scene visible | Median interval | 95th percentile |
| --- | ---: | ---: | ---: |
| [Development before fix](active-max-before.json) | 8.61 s | 166.7 ms | 216.7 ms |
| [Development after fix](active-max.json) | 8.69 s | 100.0 ms | 133.4 ms |
| [Production after fix](production-max.json) | 9.65 s | 116.6 ms | 166.7 ms |

Run the built app locally with the five default links. Visit `/?reefQuality=max` in a fresh Chrome context, wait for the rendered scene, 30 GLB resources and five service anchors. Discard 20 animation frames and measure 120 intervals. All three runs used a 2880 × 1800 drawing buffer. Load times include local browser startup work after navigation. They do not predict remote network latency. Production delivered about 8.6 fps at the median, below the 60 fps target. The development controller previously responded to a sustained slow window by resizing and rendering the same locked tier every frame. A 110-frame regression reproduced 50 unnecessary calls to setSize on both fixed presets. Both now record zero. Standard retains adaptive quality.

## Matched preset check

Use the development server with `?lookdev=1&seed=2026&time=1.25&preset=full-scene&labels=off` and add the selected `reefQuality`. The fixed-pose test explicitly renders at 1×, refreshes shadows and records the last 120 intervals. These numbers describe one local run per preset. All 30 GLBs loaded in each run and the measured byte counts agree with the asset tests.

| Run | GLB bytes | Median interval | 95th percentile |
| --- | ---: | ---: | ---: |
| [Max desktop](max1440.json) | 357,867,468 | 83.3 ms | 116.6 ms |
| [Medium desktop](medium1440.json) | 59,825,864 | 66.7 ms | 100.0 ms |
| [Standard desktop](standard1440.json) | 41,588,816 | 66.6 ms | 83.4 ms |
| [Standard phone](standard402.json) | 41,588,816 | 33.3 ms | 50.1 ms |

The [previous desktop scene](../aq70-3/reef-fresh-1440-20261211.json) recorded 50.0 ms at the median. The new colonies add 596,070 submitted triangles across the Standard desktop render passes. Further work on draw cost and sustained hardware testing remains with AQ-70.3 and AQ-76.
