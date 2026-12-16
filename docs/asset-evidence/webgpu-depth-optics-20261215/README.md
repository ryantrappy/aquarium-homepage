# WebGPU `viewZ` Short-Range Contact AO & Beer-Lambert Optical Depth (AQ-70.5.1)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-depth-optics.ts`](../../../src/rendering/scene/webgpu-depth-optics.ts) and wired it into [`src/rendering/scene/webgpu-lighting.ts`](../../../src/rendering/scene/webgpu-lighting.ts) in linear HDR space with zero extra geometry passes:
  - **Short-range `viewZ` contact AO**: 8 rotated taps (`2.8` & `6.6` CSS px) strictly range-gated to `0.012–0.34 m` depth delta so moving sand invertebrates (crab, shrimp, snail, hermit), rubble pebbles, coral folds, and rock ledges cast crisp contact grounding without producing halos behind swimming fish.
  - **Beer-Lambert optical depth separation**: physically ordered Pope & Fry linear red/green/blue attenuation beyond `6.3 m` camera distance keeps foreground hero fish vibrant while subtly cooling deeper rear reef geometry.
- Added unit coverage in [`src/rendering/scene/webgpu-depth-optics.test.ts`](../../../src/rendering/scene/webgpu-depth-optics.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max Pre | WebGPU Max Post | WebGPU Standard Pre | WebGPU Standard Post |
| --- | ---: | ---: | ---: | ---: |
| Trochus snail sand-contact zone (`1480,1680,1580,1770`) luma / `p05` | 158.2 / 36.0 | **151.0 / 33.0** | 158.8 / 49.6 | **147.1 / 47.1** |
| Deep rear corridor (`1280,1340,1620,1470`) RGB (Beer-Lambert red drop) | (86.0, 108.7, 134.2) | **(62.3, 88.5, 115.1)** | (86.4, 109.2, 134.6) | **(55.7, 83.4, 110.7)** |

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in both Max (`samples=0`) and Standard (`samples=4`).
- `npm run typecheck`, `webgpu-depth-optics.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
