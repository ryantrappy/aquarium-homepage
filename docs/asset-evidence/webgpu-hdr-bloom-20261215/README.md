# WebGPU Selective High-Threshold Linear-HDR Bloom (AQ-70.5.2)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-bloom.ts`](../../../src/rendering/scene/webgpu-bloom.ts) wrapping Three.js TSL `BloomNode` (`threshold = 1.05`, `strength = 0.22`, `radius = 0.38`) with finite HDR clamping (`maxInputRadiance = 6.0`) and wired it cleanly into [`src/rendering/scene/webgpu-lighting.ts`](../../../src/rendering/scene/webgpu-lighting.ts) prior to `renderOutput` ACES tone mapping (with `bloomPass.dispose()` cleanup).
- Adds subtle photographic lens halation exclusively to peak linear-HDR highlights (overhead water-surface LED glints, peak caustic cusps, glowing actinic coral tips) with near-zero effect (`≤ 0.08` RGB delta) on fish or live rock.
- Added unit coverage in [`src/rendering/scene/webgpu-bloom.test.ts`](../../../src/rendering/scene/webgpu-bloom.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max | WebGPU Standard |
| --- | ---: | ---: |
| Waterline LED highlight zone (`240,0,2640,220`) mean RGB halo delta | `[4.24, 4.18, 3.16]` | `[3.53, 3.58, 2.77]` |
| Mid-reef live rock (`1200,920,1650,1120`) mean RGB delta (zero haze) | `[0.05, 0.08, 0.04]` | `[0.03, 0.04, 0.03]` |

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-bloom.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
