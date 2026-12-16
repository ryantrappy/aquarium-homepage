# WebGPU Organic Shadow-Masked Caustics (AQ-70.6.3)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `4828491`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800` backing canvas) and **Standard** (`/`, `2160×1350` backing canvas) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce` enabled from page load for identical fish, wave, and camera poses.

## What Changed

- Added [`src/rendering/scene/webgpu-caustics.ts`](../../../src/rendering/scene/webgpu-caustics.ts) implementing a dual-layer curl-warped organic cellular caustic field with bright crossing cusps, subtle RGB refractive dispersion on the sandbed, and post-shadow linear irradiance (`litLuma / albedoLuma`) plus 3D sky-visibility gating inside `MeshStandardNodeMaterial.outputNode`.
- Removed the single-layer Euclidean Voronoi paving-tile sample and unmasked caustic `emissiveNode` path in [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts) so cast shadows under the reef arch, rocks, and coral overhangs no longer emit glowing polygonal tiles.
- Left the WebGL compatibility fallback untouched (`src/rendering/scene/caustics.ts`).

## Comparisons

### WebGPU Max (`?reefQuality=max`)

![PR 1 WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)

![PR 1 WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max Pre | WebGPU Max Post | WebGPU Standard Pre | WebGPU Standard Post |
| --- | ---: | ---: | ---: | ---: |
| Full-frame mean luma (0–255) | 51.5 | 52.0 | 52.1 | 52.8 |
| Sunlit sand (`1100,1540,1820,1740`) mean luma | 157.8 | 159.2 | 158.8 | 160.3 |
| Sunlit sand p95 brightness (caustic cusps) | 189.5 | **196.0** | 190.0 | **196.3** |
| Sunlit sand local gradient sharpness | 3.92 | **4.37 (+11.5%)** | 3.05 | **3.44 (+12.8%)** |
| Rear sunlit corridor (`1300,1340,1600,1420`) luma std | 16.9 | **22.5** | — | — |
| WebGL fallback parity (`?reefQuality=max&renderer=webgl`) | — | **0.000 mean abs RGB diff** | — | — |

## Verification

- **Native WebGPU**: `canvas.dataset.renderer === "webgpu"`, zero console errors or WGSL pipeline warnings in both Max and Standard.
- **Animation & Pause**: Live playback sunlit sand diff across frames = `[25.0, 23.4, 21.9]` mean RGB delta; after pressing Pause = `[0.0, 0.0, 0.0]` (`max diff = 0`).
- **WebGL Compatibility**: `?reefQuality=max&renderer=webgl` matches `main` baseline with `[0.0, 0.0, 0.0]` mean abs RGB diff.
- **Automated Checks**: `npm run typecheck`, `src/rendering/scene/webgpu-caustics.test.ts`, `src/rendering/scene/webgpu-surfaces.test.ts`, `src/rendering/scene/caustics.test.ts`, and `npm run build` all pass.
