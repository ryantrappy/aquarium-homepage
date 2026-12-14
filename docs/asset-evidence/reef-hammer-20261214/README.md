# Hammer coral under the reef LEDs

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.11.1, AQ-70.11.2, AQ-70.11.3
Owner: @root
Updated: 2026-12-14
Upstream: docs/rendering.md, docs/requirements.md
Downstream: src/rendering/scene/hammer-coral.ts, src/rendering/scene/webgpu-surfaces.ts, src/rendering/scene/webgpu-motion.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Local visual and browser checks. Backlog controls acceptance.
> - **Summary**: Matched views of the left-front hammer colony on WebGPU.

| Previous tissue at `2255a3a` | Rounded tips with light passing through the columns |
|---|---|
| ![Yellow, sharply folded ends and dark sides](before.png) | ![Pale green cushions on translucent brown tentacles](after.png) |

The [tissue study of *Fimbriaphyllia ancora*, figure 2](https://www.nature.com/articles/s42003-024-06544-4#Fig2) shows hollow tentacles expanded with seawater, brown columns and pale tips that fluoresce green. The [Western Australian Museum](https://museum.wa.gov.au/online-collections/names/euphyllia-ancora/) describes their curved ends. The native renderer keeps a fuller cross section through the bend. It shades the actual tissue pigment, varies opacity with viewing angle and concentrates the green response at the tips. Fine variation follows the resting surface through motion. Transmission uses alpha blending and scattered fill. The pigment and optical coefficients are visual estimates.

Both captures use the production build, Chrome 158, Max WebGPU, 1440 × 900 CSS pixels at 2×, reduced motion, five service fish and one zoom step. The crops start at (44, 1100) in the 2880 × 1800 frame and measure 727 × 528 pixels. The shipped Max model test compares crown thickness, pigment, attachment opacity and triangle count. The Blender files and shipped GLBs are unchanged.

The full WebGL Max capture differed from the `8f31812` baseline at 32 of 5,184,000 pixels with a maximum channel difference of 10/255. The new geometry requires WebGPU at assembly time and the shader runs in the native surface library only.

## Fixed-camera motion check

The original WebGPU conversion left the source material on each mesh. Three r187 checked that source for live nodes and skipped object uniform uploads after the first draw on a stationary mesh. The converted materials with live inputs now opt into the observer's node refresh path. This also covers the surface clock, caustics and fish flex where they use the same conversion.

To isolate this change, keep the original sway equations, freeze the rest of the scene and advance only the reef controller through 0, 1, 2, 3, 4 and 5 seconds. Render after each update at the same camera zoom and capture (0, 545) through (380, 795) in CSS pixels. The controller uniforms advanced in both runs. All six 760 × 500 crops at `d89e992` had the same SHA-1 prefix `0dc744c33f00`. With the observer fix, the first frame matched that baseline and the remaining five had distinct prefixes `37dd49789bba`, `9451fc5191f2`, `6c9231193e76`, `941f12d055a5` and `76936d489e4e`. This diagnostic used the local Vite build and changed the clock only in the browser test session.

## Shared current in the left colony

| 2 seconds | 5 seconds |
|---|---|
| ![Hammer and torch bending to the right](right.png) | ![Hammer and torch returning to the left](left.png) |

[Tidal Gardens' hammer coral observations](https://tidalgardens.com/articles/coral-care-articles/hammer-coral-care.html) describe the tentacles moving with the water. [Malul, Holzman and Shavit](https://pubmed.ncbi.nlm.nih.gov/32576109/) found a phase difference between flexible coral tentacles and oscillating water. That study motivates the lag. The individual species' timing, excursions and secondary eddies here are animation choices. The two native captures advance only the reef clock as above.

The two colonies share the same reversing current. The longer torch tentacles trail the hammer. Each tentacle bends from its anchored foot and its tip moves as a unit. A Chrome WebGPU compute check used the same `reefSurge` function as the vertex shader for 600 time steps (0 through 59.9 seconds in 0.1 second increments), 64 evenly spaced phases and 11 weights (0 through 1). All 844,800 vectors were finite. Both attachments had zero displacement. Distances are in local model units, before colony scaling.

| Colony | First positive mean tip X | Mean X at 2 s | Mean X at 5 s | Largest displacement sampled | Reserved margin |
|---|---:|---:|---:|---:|---:|
| Hammer | 0.7 s | 0.00940 | −0.00946 | 0.012344 | 0.0175 |
| Torch | 1.3 s | 0.02225 | −0.02159 | 0.039382 | 0.0560 |

The maximum component magnitudes before amplitude and weight are 1.12, 0.376 and 0.53. Their combined length stays below 1.31. The collision allowance uses 1.75. The Max assembly tests check the real bounds, clock freeze, resume and reduced motion in both renderer configurations. WebGL retains its earlier sway and hammer amplitude.
