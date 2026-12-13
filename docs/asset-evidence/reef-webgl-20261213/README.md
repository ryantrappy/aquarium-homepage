# WebGL rendering at 2× density

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-146, AQ-147
Owner: @root
Updated: 2026-12-13
Upstream: docs/requirements.md, docs/rendering.md, docs/photorealism-budgets.md
Downstream: src/rendering/scene/aquarium.ts, src/rendering/scene/retina-antialias.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Local measurements. Backlog controls acceptance.
> - **Summary**: Changes to rendering cost at fixed resolution. The native M3 Air test remains open.

## Edge filtering · AQ-146

The baseline is the merge of PR 66 at `3f0978d`. The earlier [WebGPU evaluation](../../research/webgpu-evaluation-aq77.md) identified a large shader port. Current fish, coral and water shading still depend on WebGL shader hooks. Profiling the existing renderer exposed a cheaper place to start.

In a preliminary production run, suppressing all main coral draws reduced the average interval from 33.1–35.0 ms to 21.4 ms. Disabling the four hardware samples per pixel for the whole scene also helped. Bare single sampling left visible steps on the thinnest tentacles. The stock Three.js FXAA pass softened fine branch relief. [Compare all four at native pixel size](edges.png).

The selected filter samples a pixel and its four nearest neighbors after tone mapping. It smooths high-contrast corners while leaving gradients and axis-aligned edges intact. Only Max at 2× uses it. The renderer reuses an RGBA8 copy of the finished canvas (19.8 MiB at 2880 × 1800), releases it on resize or disposal, and keeps the original frame if filtering fails. Lower densities and other tiers retain hardware antialiasing.

### Measurement method

Run `npm run build` then serve the build locally with the five example services. Open `/?reefQuality=max` in fresh headless Chrome 158 contexts with GPU acceleration on the Apple M4. Set the viewport to 1440 × 900 CSS pixels at device scale 2. Verify five links, the rendered class and a 2880 × 1800 canvas. Discard 24 animation frames and record 180 consecutive requestAnimationFrame intervals per run. No WebGL instrumentation is active during the timing runs.

| Build in run order | Mean ms | Median ms | 95th percentile ms |
| --- | ---: | ---: | ---: |
| Main 1 | 38.33 | 33.4 | 50.1 |
| Edge filter 1 | 29.07 | 33.3 | 33.4 |
| Edge filter 2 | 29.07 | 33.3 | 33.4 |
| Main 2 | 38.61 | 33.4 | 50.0 |

The [recorded intervals](frames.json) include browser scheduling. Mean interval fell 24% and the slowest frames improved. The median still exceeds the 16.7 ms target.

For the separate visual check use reduced motion and read the preserved drawing buffer at full size after settling. Against main the mean absolute RGB difference was 1.11 of 255 at overview and 1.24 after one zoom step. Typecheck, build, 78 focused tests, five example links, Pause, Resume, reduced motion and both dialogs passed.

## Combined light and edge pass · AQ-147

At 2× Max the raymarch supplies the same 720 × 450 radiance texture to the edge filter. The shader adds the RGB contribution directly. It avoids a separate blended draw over all 5,184,000 canvas pixels. Offscreen targets and the other quality paths keep the original copy. If the filter fails the additive copy still runs. A WebGL trace confirmed one screen triangle after the shaft draw.

Repeated the timing method with the combined version first and last. In [run order](frames.json), mean intervals were 28.24 ms (fuse1), 28.33 ms (pass1), 29.54 ms (pass2) and 27.50 ms (fuse2). The difference between means was small. All four runs measured 33.3 ms median and 33.4 ms p95. The full-size overview and zoom differed by less than 0.004 of 255 mean absolute RGB from AQ-146. Typecheck, production build, 82 focused tests and the live controls in both Max and Standard passed.
