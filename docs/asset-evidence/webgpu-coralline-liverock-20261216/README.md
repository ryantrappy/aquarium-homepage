# Porous Coralline Limestone Live Rock & Cool Sand Bounce (`webgpu-rock.ts`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ddd1a9c`) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Changes

- **Porous Calcareous Limestone & Mature Coralline Algae** (`webgpu-rock.ts`): Replaced rusty orange-brown carbonate (`(1.18, 0.58, 0.33)` → `(2.22, 1.31, 0.55)`) and maroon-salmon coralline (`(1.13, 0.42, 0.48)`) — which collapsed toward dark charcoal under 16,000K blue-cyan reef LEDs — with cool weathered calcareous limestone encrusted with plum-violet / rose-magenta coralline algae plates matching `docs/more-realistic-reef-guide.png`. Raised crevice shadow floor (`0.022` → `0.082`) and moderated pit darkening (`0.59` → `0.44`) so stone pores remain sculptural rather than crushed black.
- **Cool Cyan-Aqua Sand Bounce in Overhangs** (`webgpu-surfaces.ts`): Replaced warm brown rock underside emission (`vec3(.28, .19, .11)`) with cool cyan-aqua aragonite sand bounce (`vec3(.18, .30, .42)`) plus subtle ambient fill into the arch ceiling and shadowed rock walls.

## Measured Shadow & Tonal Lift (`1440×900` CSS @ `2×`, Native WebGPU)

| Region | Max Before (`ddd1a9c`) | Max After | Standard Before | Standard After |
| --- | ---: | ---: | ---: | ---: |
| Full frame `p10` shadow luminance | `0.051` | **`0.074`** | `0.055` | **`0.077`** |
| Center arch rock `p10` / mean | `0.026` / `0.116` | **`0.067` / `0.154`** | `0.028` / `0.118` | **`0.070` / `0.157`** |
| Left rock wall `p10` | `0.008` | **`0.039`** | `0.009` | **`0.043`** |

## Comparison Captures

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800`)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350`)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/webgpu-rock.test.ts src/rendering/scene/webgpu-surfaces.test.ts` — 3/3 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): 0 console errors/warnings on Max and Standard
