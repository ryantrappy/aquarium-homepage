# Fine waterline reflections

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-150
Owner: @root
Updated: 2026-12-15
Upstream: AQ-150, docs/requirements.md
Downstream: src/rendering/scene/webgpu-led-reflection.ts, src/rendering/scene/webgpu-water.ts, src/rendering/scene/webgpu.ts, src/rendering/scene/webgpu-fixture.test.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Evidentiary
> - **Backlog Reference**: AQ-150
> - **Summary**: Matched native WebGPU captures compare the three overhead fixtures with finer, less prominent highlights.

## What changed

This is an alternative to [PR 72](https://github.com/ryantrappy/aquarium-homepage/pull/72). The left column shows main at `ad8b6ec`, including the sand and caustic changes. The right column retains the same three fixtures and projection distances. The [LED texture](../../../src/rendering/scene/webgpu-led-reflection.ts) softens each lens and dims the outside rows. The [water shader](../../../src/rendering/scene/webgpu-water.ts) lets small ripples facing the viewer catch the brightest light and filters detailed reef colors through a lower-resolution level of the existing cube map. This remains an artistic approximation of the [underwater interface](../../requirements.md#underwater-water-surface).

## Native WebGPU comparisons

Both production builds ran in Chrome at 1440 × 900 CSS pixels and 2× device scale with reduced motion enabled before loading. Only the canvas was visible for these screenshots. Each board shows the whole tank, all three fixtures and a 960 × 210 center crop at one screenshot pixel per image pixel. Open the PNG at its original size to judge the highlights.

### Max

![Max before and after with the center fixture at screenshot resolution](comparison-max.png)

### Standard

![Standard before and after with the center fixture at screenshot resolution](comparison-standard.png)

## Measurements

The 2880 × 1800 screenshots cover a 2880 × 1800 Max buffer or a browser-scaled 2160 × 1350 Standard buffer. Measurements use the central 2400 × 210 pixels at the top, starting at x = 240. Luma uses 0.2126 R + 0.7152 G + 0.0722 B on 8-bit screenshot values. These figures describe brightness and coverage. Visual acceptance remains with the reviewer.

| Waterline metric | Max before | Max after | Standard before | Standard after |
| --- | ---: | ---: | ---: | ---: |
| Mean luma | 58.3 | 39.1 | 59.4 | 39.4 |
| 99th percentile luma | 229.7 | 167.9 | 225.5 | 163.0 |
| Area above luma 150 | 8.27% | 1.49% | 8.86% | 1.40% |

## Verification

- Both displayed pairs match exactly below the top 300 screenshot rows. Two small sand shadows varied on separate Standard loads of both builds. The Standard board uses complete frames with matching shadows.
- Mean absolute RGB change in the Max waterline across two live frames was 15.37 levels. Paused and reduced-motion frame pairs each matched exactly.
- Native WebGPU also rendered at 402 × 874 CSS pixels. No console errors or shader warnings appeared during the captures.
- Forced Max WebGL differed by a mean absolute 0.0000021 levels per channel and a maximum of 2 out of 255. The fallback code is unchanged.
- The production build, typecheck and 1,217 tests passed, including the [fixture checks](../../../src/rendering/scene/webgpu-fixture.test.ts) for lens falloff, blue spill and dark gaps.
