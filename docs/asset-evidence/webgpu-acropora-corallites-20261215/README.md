# WebGPU Acropora Corallite Cup Shading & Crown Softness (AQ-70.11.6)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-acropora.ts`](../../../src/rendering/scene/webgpu-acropora.ts) and wired it into `grade.branchHeight` inside [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts):
  - Added restrained subsurface tissue wrap-transmission targeted strictly at steep downward radial corallite undersides (`up < 0.08`) so raised corallites no longer snap into harsh dark faceted blocks on Max or decimated Standard meshes.
  - Refined axial growing tips and subtle radial cup-rim highlights while preserving deep royal-purple/cobalt branch contrast and applying waxy living-coenosarc roughness (`0.48–0.64`).
- Added unit tests in [`src/rendering/scene/webgpu-acropora.test.ts`](../../../src/rendering/scene/webgpu-acropora.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-acropora.test.ts`, `webgpu-surfaces.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
