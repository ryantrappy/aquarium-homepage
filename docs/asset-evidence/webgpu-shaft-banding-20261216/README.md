# Fix Volumetric Shaft Diagonal Banding & Boost Sunbeams (`webgpu-lighting.ts`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ddd1a9c`) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Root Cause & Fix

- **Eliminated Diagonal Corduroy Banding**: The previous `reefShafts` pass used Interleaved Gradient Noise (`fx = -0.444, fy = +0.309` cycles/texel) filtered with a `±1.25`-texel 4-tap box (`2.5` texels wide — nearly in-phase with IGN's `2.25`-texel horizontal period), imprinting ~60° diagonal stripes (`9.17 × 13.33 px` at `2880×1800`) across the dark open-water flanks. Switching to exact 2×2 Bayer sub-step strata (`{0.125, 0.375, 0.625, 0.875}`) paired with a matching `±0.5`-texel bilinear tent filter cancels periodic jitter variance identically to zero across every upsampled screen pixel.
- **Stronger, Cleaner Slanted Sunbeams**: Raised raymarch integration from `16` to `20` steps (80 effective strata across each 2×2 block), tightened beam contrast (`pow(..., 1.55)`), slightly reduced broad un-beamed veil (`0.034`), and lifted linear-HDR shaft radiance so slanted sunbeams read clearly through the upper water column without washing out foreground fish.

## Measured Results

| Metric | Max Before | Max After | Standard Before | Standard After |
| --- | ---: | ---: | ---: | ---: |
| IGN-band peak (right open water) | `60.04` | **`18.28`** (0 visible striping) | `56.93` | **`17.13`** (0 visible striping) |
| Upper water beam contrast (`p90 − p10`) | `23.1` | **`29.9`** | `23.2` | **`29.9`** |

## Comparison Captures

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800`)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350`)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/webgpu-shafts.test.ts src/rendering/scene/webgpu-depth-optics.test.ts` — 7/7 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): 0 console errors/warnings on Max and Standard
