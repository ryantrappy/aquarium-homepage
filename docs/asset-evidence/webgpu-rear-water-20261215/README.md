# WebGPU Deep-Water Sapphire-Teal Gradient (AQ-86.1)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Updated `rearWaterShader` in [`src/rendering/scene/webgpu-fixture.ts`](../../../src/rendering/scene/webgpu-fixture.ts) to lift the rear water backdrop from a near-black cave (`deep = (0.0012, 0.005, 0.012)`) to a rich lit aquarium sapphire-teal gradient descending smoothly from the three overhead LED fixtures into deep marine navy across the flanks and through the central rock arch opening.
- Added unit coverage in [`src/rendering/scene/webgpu-fixture.test.ts`](../../../src/rendering/scene/webgpu-fixture.test.ts). WebGL fallback (`src/rendering/scene/aquarium.ts`) is completely untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max Pre | WebGPU Max Post | WebGPU Standard Pre | WebGPU Standard Post |
| --- | ---: | ---: | ---: | ---: |
| Whole-frame mean luma (0–1) | 0.212 | **0.232** | 0.214 | **0.234** |
| Open water (`880,260,1700,620`) mean luma / `p10` | 22.6 / 0.054 | **45.0 / 0.137** | 22.6 / 0.054 | **45.0 / 0.137** |
| Central arch opening (`1320,1140,1580,1290`) mean luma | 4.7 | **13.8 (2.9×)** | 4.5 | **13.7 (3.0×)** |
| Far-left flank (`40,240,280,620`) mean luma | 11.4 | **22.3 (2.0×)** | 11.4 | **22.3 (2.0×)** |

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-fixture.test.ts`, `webgpu-surfaces.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified (`webgpu-fixture.ts` is WebGPU-only).
