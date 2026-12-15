# WebGPU Natural Wave-Refracted Water Surface & Diffused LED Reflections (AQ-70.6.4)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `4828491`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800` backing canvas) and **Standard** (`/`, `2160×1350` backing canvas) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce` enabled from page load for identical fish, wave, and camera poses.

## What Changed

- Updated [`src/rendering/scene/webgpu-led-reflection.ts`](../../../src/rendering/scene/webgpu-led-reflection.ts):
  - Replaced the harsh full-brightness rectangular 13×3 diode checkerboard texture with softly diffused multi-channel reef LED optical clusters wrapped in an elliptical falloff envelope and strict dark inter-fixture border.
  - Increased Snell-like wave-slope refraction dispersion (`slopeWarpX`, `slopeWarpZ`) in `ledProjectionShader` so moving water facets organically break and bend the overhead light pools.
- Updated [`src/rendering/scene/webgpu-water.ts`](../../../src/rendering/scene/webgpu-water.ts):
  - Removed the `0.32` horizontal capillary wavenumber squash (`kx * 0.32`), switching to balanced multi-directional fluid capillary wavelets.
  - Modulated overhead LED radiance by wave-facet tilt (`facetBreak`) and converging crest focus (`crestSparkle`), added restrained water-absorbed liquid TIR reef shimmer across the surrounding ceiling, and added a subtle front-glass meniscus highlight.
- Left the WebGL compatibility fallback untouched (`src/rendering/scene/water-surface.ts`).

## Comparisons

### WebGPU Max (`?reefQuality=max`)

![PR 3 WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)

![PR 3 WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max Pre | WebGPU Max Post | WebGPU Standard Pre | WebGPU Standard Post |
| --- | ---: | ---: | ---: | ---: |
| Waterline (`240,0,2640,210`) vertical/horizontal gradient ratio (`gy/gx`, lower = less horizontal stripe stretch) | 5.17 | **3.24 (-37.3%)** | 4.83 | **3.16 (-34.6%)** |
| Waterline mean luma / p95 crest highlight | 58.5 / 176.0 | **62.0 / 198.8** | 59.6 / 174.4 | **62.5 / 198.6** |
| Surrounding TIR ceiling (`950,20,1180,180`) `gy/gx` | 5.58 | **3.86 (-30.8%)** | 4.71 | **3.46 (-26.5%)** |
| Surrounding TIR ceiling mean luma (restrained dark marine) | 32.1 | **31.2** | 32.9 | **31.6** |
| WebGL fallback parity (`?reefQuality=max&renderer=webgl`) | — | **0.000 mean abs RGB diff** | — | — |

## Verification

- **Native WebGPU**: `canvas.dataset.renderer === "webgpu"`, zero console errors or WGSL pipeline warnings in both Max and Standard.
- **Animation & Pause**: Live playback waterline diff across frames = `[24.9, 25.1, 25.3]` mean RGB delta; after pressing Pause = `[0.0, 0.0, 0.0]` (`max diff = 0`).
- **WebGL Compatibility**: `?reefQuality=max&renderer=webgl` matches `main` baseline with `[0.0, 0.0, 0.0]` mean abs RGB diff.
- **Automated Checks**: `npm run typecheck`, `src/rendering/scene/webgpu-water.test.ts`, `src/rendering/scene/webgpu-fixture.test.ts`, `src/rendering/scene/webgpu-surfaces.test.ts`, and `npm run build` all pass.
