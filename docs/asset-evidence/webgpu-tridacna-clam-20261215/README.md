# WebGPU Iridescent Banded Tridacna Clam & Shell Scutes (AQ-70.11.5)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-clam.ts`](../../../src/rendering/scene/webgpu-clam.ts) and wired it into [`src/rendering/scene/webgpu.ts`](../../../src/rendering/scene/webgpu.ts) and [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts):
  - Replaced the flat over-saturated solid electric-cobalt mantle wash on `coral_17_tridacna_clam_rightfront` with sinuous iridescent sapphire, electric-turquoise, royal-violet, and aqua-gold filigree wave-banding anchored in rest coordinates.
  - Preserved deep velvety indigo interior siphon depth, added glossy wet mantle roughness (`0.28`) with view-dependent turquoise-violet grazing iridescence, and refined the outer calcareous shell flutes into matte sunlit limestone scutes.
- Added unit tests in [`src/rendering/scene/webgpu-clam.test.ts`](../../../src/rendering/scene/webgpu-clam.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `npm run typecheck`, `webgpu-clam.test.ts`, `webgpu-surfaces.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
