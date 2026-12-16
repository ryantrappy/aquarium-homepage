# WebGPU AQ-122 Terrace Colony Sun-Gating & Organic Integration (AQ-70.11.7)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-terrace.ts`](../../../src/rendering/scene/webgpu-terrace.ts) and wired it into [`src/rendering/scene/webgpu.ts`](../../../src/rendering/scene/webgpu.ts) and `inputs.coralMask` inside [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts):
  - **Sun-gating across all terrace colonies**: Gated subsurface transmission & actinic fluorescence by upward normal `sun` and deepened basal contact AO so **Honeycomb Scroll** (`reef-turbinaria-honeycomb`) undersides shadow naturally with surrounding rock instead of glowing flatly.
  - **Mint Candy Cane** (`reef-caulastraea-mint`): Added organic per-polyp seafoam/pistachio/aqua hue & roughness variation, lifted harsh black mouths into dark fleshy teal tissue, and boosted fleshy rim subsurface scatter.
  - **Lagoon Chalice** (`reef-echinophyllia-lagoon`): Tamed over-saturated procedural blue/orange contrast into natural lagoon teal-slate tissue with deeper basal rock contact occlusion.
- Added unit tests in [`src/rendering/scene/webgpu-terrace.test.ts`](../../../src/rendering/scene/webgpu-terrace.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-terrace.test.ts`, `webgpu-surfaces.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
