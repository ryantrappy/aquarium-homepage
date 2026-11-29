# Upper-water light shafts

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-86
Owner: @root
Updated: 2026-11-28
Upstream: AQ-86, docs/photorealism-reference.md
Downstream: src/rendering/scene/light-shafts.ts, src/rendering/scene/light-shafts.test.ts
-->

> [!NOTE]
> This review covers the raymarched lighting on the default laptop reef.

The raymarch now intersects each view ray with the glass volume before dividing it into samples. The surface, floor and side panes bound the march, and the opaque depth buffer stops it at fish and rock. The brightest part of the shaft is emphasized near the surface. The fallback bands square their signed Gaussian distance by multiplication, which is defined for points on either side of a band.

The before and after captures are 1440×900 DPR 1 at seed 2026 and time 1.25. In raw captures, the clear upper-water patch (440, 108)–(811, 170) gains average encoded RGB values of 3.22, 5.08 and 7.58. The mid-water sample gains 0.45 on the blue channel. The inspected lower arch and sand samples are pixel-identical. [Before above and after below](comparison.jpg) · [Full reef](overview.jpg).

In two adjacent 1/60-second comparisons, the same upper-water patch has a mean absolute blue difference below 0.77 levels and a maximum of 4 levels. No assets failed and the browser reported no warnings or errors. Wider temporal coverage, stop-state evidence for this revision and frame-time benchmarking remain outside this review.

The pass-level fixture verifies wide and narrow glass bounds, opaque-depth clipping, sample order and render-state recovery. Native visual evidence covers the laptop layout. AQ-86 remains in progress.
