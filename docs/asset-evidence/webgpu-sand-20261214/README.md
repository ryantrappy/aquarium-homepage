# WebGPU Aragonite Sand Warmth, Ripple Micro-Normals & Carbonate Scatter (AQ-70.12.1)

Matched native **WebGPU** (`data-renderer="webgpu"`) pre-change (`main` @ `4828491`) vs post-change comparisons across both **Max** (`?reefQuality=max`, `2880×1800` backing canvas) and **Standard** (`/`, `2160×1350` backing canvas) at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce` enabled from page load for identical fish, wave, and camera poses.

## What Changed

- Added [`src/rendering/scene/webgpu-sand.ts`](../../../src/rendering/scene/webgpu-sand.ts) and wired it into [`src/rendering/scene/webgpu-surfaces.ts`](../../../src/rendering/scene/webgpu-surfaces.ts) and [`src/rendering/scene/webgpu.ts`](../../../src/rendering/scene/webgpu.ts):
  - Replaced the cold lavender-blue WebGPU sand multiplier (`mix((0.46,0.55,0.93), (0.84,0.78,0.84))`) with warm natural aragonite carbonate crests (`(1.04, 0.95, 0.73)`) and cool underwater reef-blue troughs (`(0.67, 0.72, 0.80)`), plus warm mineral detritus around live-rock contact footprints and rear-wall shadow tuck.
  - Added analytic screen-space bump-gradient ripple & sand-grain micro-normals on `node.normalNode` and subtle calcite/shell grain micro-sparkle on `node.roughnessNode`.
  - Added WebGPU-only idempotent scaling & seating (`enhanceWebGPUSandScatter`) for `AragoniteRubbleInstances`, `AragoniteShellInstances`, and `AragoniteCorallineInstances` (automatically re-applied if `sandBed.setLayout()` repopulates matrices) so sub-pixel 1–4 mm dust becomes natural 1.1–3.2 cm bleached limestone, pale shell, and coralline scatter fragments.
- Left the WebGL compatibility fallback untouched (`src/rendering/scene/aragonite-sand.ts`).

## Comparisons

### WebGPU Max (`?reefQuality=max`)

![PR 2 WebGPU Max Comparison](./comparison-max.png)

### WebGPU Standard (`/`)

![PR 2 WebGPU Standard Comparison](./comparison-standard.png)

## Objective Measurements

| Region / Metric | WebGPU Max Pre | WebGPU Max Post | WebGPU Standard Pre | WebGPU Standard Post |
| --- | ---: | ---: | ---: | ---: |
| Full-frame mean luma (0–255) | 51.5 | 53.4 | 52.1 | 54.0 |
| Foreground sand (`960,1520,1920,1750`) RGB | (127.5, 142.7, 172.9) | **(144.2, 155.6, 164.2)** | (128.4, 143.6, 173.6) | **(145.1, 156.4, 165.0)** |
| Foreground sand saturation (rubric target `0.05–0.20`) | 0.293 | **0.162** | 0.289 | **0.158** |
| Left rock apron (`240,1480,1000,1760`) saturation | 0.415 | **0.287** | 0.413 | **0.284** |
| WebGL fallback parity (`?reefQuality=max&renderer=webgl`) | — | **0.000 mean abs RGB diff** | — | — |

## Verification

- **Native WebGPU**: `canvas.dataset.renderer === "webgpu"`, zero console errors or WGSL pipeline warnings in both Max and Standard.
- **WebGL Compatibility**: `?reefQuality=max&renderer=webgl` matches `main` baseline with `[0.0, 0.0, 0.0]` mean abs RGB diff.
- **Automated Checks**: `npm run typecheck`, `src/rendering/scene/webgpu-sand.test.ts`, `src/rendering/scene/webgpu-surfaces.test.ts`, `src/rendering/scene/aragonite-sand.test.ts`, and `npm run build` all pass.
