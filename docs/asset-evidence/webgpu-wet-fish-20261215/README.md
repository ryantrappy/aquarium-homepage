# WebGPU Wet-Mucus Fish Specular, Backlit Fin Translucency & Dorsal Shimmer (AQ-70.8.4)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-fish-shading.ts`](../../../src/rendering/scene/webgpu-fish-shading.ts) and wired it into `if (fish)` inside [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts):
  - Removed the legacy chalky `0.54` roughness floor on fish flanks, restoring physically plausible **wet mucus specular sheen** (`roughness 0.24–0.38` on scaled flanks, `0.18–0.34` on fins, glassy `0.04–0.14` on eyes) plus subtle wet grazing catchlights along arched dorsal silhouettes.
  - Added delicate **backlit translucent fin-margin shading** across all roster species while preserving Banggai Cardinalfish fin translucency.
  - Added subtle moving **overhead dorsal water-shimmer** across sunlit fish backs coupled directly to `uCausticTime` so it freezes identically on Pause and under `prefers-reduced-motion: reduce`.
- Added unit tests in [`src/rendering/scene/webgpu-fish-shading.test.ts`](../../../src/rendering/scene/webgpu-fish-shading.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-fish-shading.test.ts`, `webgpu-surfaces.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
