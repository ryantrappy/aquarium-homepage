# WebGPU Dithered Linear-HDR Volumetric Light Shafts (AQ-86.2)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Updated [`src/rendering/scene/webgpu-lighting.ts`](../../../src/rendering/scene/webgpu-lighting.ts):
  - Added interleaved-gradient-noise ray-start dithering on the native shaft RTT texel grid to eliminate longitudinal raymarch step slicing.
  - Tuned shaft color to sunlit silver-aqua (`vec3f(0.40, 0.84, 1.05)`) with crisper beam-filament contrast descending from each overhead LED cluster.
  - Filtered the quarter-res shaft buffer with a 4-tap bilinear box tap and composited shafts in **linear HDR space prior to `renderOutput` ACES tone mapping** so bright highlights never clip over fish or sand.
- Added unit tests in [`src/rendering/scene/webgpu-shafts.test.ts`](../../../src/rendering/scene/webgpu-shafts.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max Pre | WebGPU Max Post | WebGPU Standard Pre | WebGPU Standard Post |
| --- | ---: | ---: | ---: | ---: |
| Upper shaft column (`880,180,1800,640`) mean luma | 22.4 | **30.2 (+34.8%)** | 22.5 | **30.2 (+34.2%)** |
| Upper shaft column p95 ray peak | 29.7 | **41.2 (+38.7%)** | 29.9 | **41.3 (+38.1%)** |

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-shafts.test.ts`, `webgpu-fixture.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified (`webgpu-lighting.ts` is WebGPU-only).
