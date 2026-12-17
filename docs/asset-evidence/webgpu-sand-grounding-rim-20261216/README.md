# PR 8 — Fine Sand Caustics, Organic Rock Grounding & Natural Bottom Sand Cross-Section (WebGPU)

## Summary
Refines the foreground aragonite sand bed and bottom front glass edge on native WebGPU (Max and Standard) while keeping the WebGL fallback unchanged:

1. **Finer, crisper sand caustic web (`src/rendering/scene/webgpu-caustics.ts`)**:
   - Increased `WEBGPU_CAUSTIC_SAND_SCALE` (`5.4 → 6.5`) and `WEBGPU_CAUSTIC_DISPERSION` (`0.028 → 0.032`) so caustic filaments tighten into delicate, higher-frequency reef sunlight lacing across the aragonite floor.
   - Tuned sand caustic `focusMod` (`0.84`, clamp `0.48..1.30`), shadow trough contrast (`darkening` cap `0.22 → 0.25`), and `surfaceGain` (`2.55 → 2.95`).
2. **Organic rock-base contact grounding (`src/rendering/scene/webgpu-sand.ts`)**:
   - Modulated rock-base contact occlusion footprints with two-octave rubble `apronNoise`, tightened radius falloff (`0.55..1.55 → 0.58..1.24`), and lifted the contact occlusion floor (`0.44 → 0.64`) so live rock skirts seat into natural mineral rubble contours instead of casting a smooth dark oval puddle across the left-front sand apron.
3. **Natural compacted sand cross-section at the bottom glass edge (`src/rendering/scene/webgpu-surfaces.ts`)**:
   - Replaced the dark `#262936` bezel-like bottom strip on `sandEdge` with a compacted aragonite sand cross-section (`#726c62 → #9d9485 → #cbc0ab`), eliminating the harsh black bottom line along the rimless front pane.

## Native WebGPU Comparisons (1440×900 CSS @ 2× DPR, `prefers-reduced-motion: reduce`)

### WebGPU Max (`?reefQuality=max`, `2880×1800`)
![WebGPU Max comparison](./comparison-max.png)

### WebGPU Standard (`/`, `2160×1350`)
![WebGPU Standard comparison](./comparison-standard.png)

## Measured Metrics (`main @ ddd1a9c` → `feat/webgpu-sand-grounding-rim`)

| Region (2880×1800 capture) | WebGPU Max (`Before → After`) | WebGPU Standard (`Before → After`) |
| --- | --- | --- |
| Full frame luminance `mean` / `p90` | `0.254 → 0.259` / `0.619 → 0.633` | `0.257 → 0.260` / `0.614 → 0.626` |
| Full frame caustic `freq` / `spacing` | `23.07 → 23.23 cy/kpx` / `43.3 → 43.0 px` | `21.30 → 21.48 cy/kpx` / `47.0 → 46.6 px` |
| Open sand bed (`480..2360, 1520..1760`) `mean` / `p10` | `0.541 → 0.570` / `0.130 → 0.179` | `0.551 → 0.563` / `0.144 → 0.174` |
| Left rock-sand apron (`240..780, 1460..1620`) `mean` / `p90` | `0.162 → 0.236` / `0.487 → 0.592` | `0.203 → 0.198` / `0.517 → 0.560` |
| Bottom glass rim strip (`200..2680, 1765..1800`) `p10` / `mean` | `0.023 → 0.129` / `0.275 → 0.325` | `0.023 → 0.129` / `0.279 → 0.324` |

## Verification
- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/webgpu-sand-grounding-rim.test.ts` — 10/10 tests passed
- `npm run build` — passed
- Native WebGPU (`data-renderer="webgpu"`) verified visually on both Max and Standard with zero console errors.
