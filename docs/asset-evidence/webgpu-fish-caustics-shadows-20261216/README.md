# PR #94 — Wave-Coupled Dorsal Fish Caustics & Analytical Sand Shadows (WebGPU, Rebased on #98)

## Summary
Rebased onto current `main` (`c2a2152`, including `#98`'s sand caustics, organic rock-apron grounding, and natural sand rim) and updated per review feedback:

1. **Integrated `#98` sand caustics (`src/rendering/scene/webgpu-caustics.ts`, `src/rendering/scene/webgpu-sand.ts`)**:
   - Preserves `#98`'s `WEBGPU_CAUSTIC_SAND_SCALE = 6.5`, `WEBGPU_CAUSTIC_DISPERSION = 0.032`, `focusMod`, `darkening` cap (`0.25`), sand `surfaceGain` (`2.95`), and organic rock-apron `apronNoise`.
   - Drives fish dorsal caustics (`surfaceGain` `0.96` + `effectiveUp`) from the shared wave-coupled caustic field while removing the old uncoupled sine shimmer from `webgpu-fish-shading.ts`.
2. **Eliminated shadow popping during live motion (`src/rendering/scene/webgpu-sand.ts`, `src/rendering/scene/webgpu.ts`, `src/rendering/scene/aquarium.ts`)**:
   - Expanded analytical sand shadow slots from `6` to `12` (`WEBGPU_FISH_SHADOW_SLOTS = 12`) with deterministic `selectWebGPUFishShadowCasters` ranking (`radius` desc, stable `id` asc) so all primary and mid-size reef swimmers retain invariant shadow slots without 6th/7th-slot eviction popping.
   - Removed transient label-raycast occlusion (`!item.visible`) and hard vertical cutoff (`y <= -2.1`) from caster submission; shadows now track physical 3D mesh presence and rely solely on the shader's smooth $C^1$ `aboveSand` (`smoothstep(0.05, 0.30, h)`) and `heightFade` attenuation.

## Native WebGPU Comparisons (`main @ c2a2152` Disabled vs PR #94 Enabled)

### WebGPU Max (`?reefQuality=max`, `2880×1800`)
![WebGPU Max comparison](./comparison-max.png)

### WebGPU Standard (`/`, `2160×1350`)
![WebGPU Standard comparison](./comparison-standard.png)

## Measured Sand-Shadow Deltas & Live Motion Check (`main @ c2a2152` → PR #94)

| Region / Metric | WebGPU Max (`2880×1800`) | WebGPU Standard (`2160×1350`) |
| --- | --- | --- |
| Full open foreground sand (`400..2480, 1460..1760`) `mean` / `p5` ΔL | `-3.77 / 255` / `-21.21 / 255` | `-6.55 / 255` / `-22.71 / 255` |
| Right-front sand under Blue & Yellow Tang (`1680..2680, 1480..1760`) `mean` / `p5` ΔL | `-9.58 / 255` / `-22.49 / 255` | `-10.57 / 255` / `-23.42 / 255` |
| Under-arch sand (`1020..1680, 1320..1560`) `mean` ΔL (unshadowed control) | `-0.79 / 255` | `-0.80 / 255` |
| Live-motion 90-frame WebGPU Standard (`prefers-reduced-motion: no-preference`) | — | Held `2160×1350` at `16.85 ms` mean / `16.7 ms` p50 / `18.6 ms` p95 |

## Verification
- `npm run typecheck` — passed
- `npm test` — all 113 test files passed (including `webgpu-fish-caustics-shadows.test.ts` and `webgpu-sand-grounding-rim.test.ts`)
- `npm run build` — passed
- Native WebGPU (`data-renderer="webgpu"`) inspected visually (upper-water + sand-bed crops) and during live swimming with zero console errors.
