# WebGPU Translucent Rose Bubble-Tip Host Anemone (AQ-70.11.4)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `ad8b6ec`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800`) and **Standard** (`/`, `2160×1350`) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## What Changed

- Added [`src/rendering/scene/webgpu-anemone.ts`](../../../src/rendering/scene/webgpu-anemone.ts) and wired it into [`src/rendering/scene/webgpu.ts`](../../../src/rendering/scene/webgpu.ts) and [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts):
  - **Geometry**: Reshaped `anemone_tentacle_crown` (`coral_14_anemone_goniopora_rightfront`) exclusively on WebGPU from stiff pale spiky needles into slim stalks swelling into plump *Entacmaea quadricolor* bubble tips (`t ≈ 0.77`) that taper to soft rounded tips and curve naturally into the current while preserving `uv1` sway channels.
  - **Tissue Shading**: Added translucent fleshy Rose Bubble-Tip Anemone shading — deep burgundy-plum oral disc, water-filled translucent crimson-rose shafts with organic pigment flecking, glowing pearlescent rose-coral bulbous tips, glossy wet mucus roughness (`0.19–0.38`), grazing-angle opacity, and backlit subsurface rim transmission.
- Added unit tests in [`src/rendering/scene/webgpu-anemone.test.ts`](../../../src/rendering/scene/webgpu-anemone.test.ts). WebGL fallback is untouched.

## Comparisons

### WebGPU Max (`?reefQuality=max`)
![WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)
![WebGPU Standard Comparison](./comparison-standard.png)

## Verification

- Native WebGPU (`data-renderer="webgpu"`), zero console errors or WGSL warnings in Max and Standard.
- `uv1` sway channels preserved so live reversing-current sway and pause/reduced-motion freeze work identically.
- `npm run typecheck`, `webgpu-anemone.test.ts`, `webgpu-surfaces.test.ts`, and `npm run build` pass.
- Zero WebGL code paths modified.
