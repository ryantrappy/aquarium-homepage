# Hero Tang Subsurface Warmth, Belly Bounce & Eye Catchlights (`webgpu-species-polish.ts`, `webgpu-fish-shading.ts`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ddd1a9c`) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Changes

- **Yellow Tang Luminous Golden-Canary SSS** (`webgpu-species-polish.ts`): Added `'yellow-tang'` to `POLISHED_FISH_SPECIES` with golden-canary pigment balance (`R > G >> B`), warm golden subsurface wrap on shaded flanks/belly (`vec3(0.96, 0.72, 0.08)`), translucent lemon-gold fin rim transmission, and silky wet-scale roughness (`0.20–0.24`), eliminating the olive-chartreuse clay cast under 16,000K blue-cyan reef LEDs.
- **Blue Tang Cobalt Scale Sheen & Belly Bounce** (`webgpu-species-polish.ts`, `webgpu.ts`): Added `'blue-tang'` to `POLISHED_FISH_SPECIES` and moved `tagWebGPUFishSpecies` after `prepareBlueTang`/`prepareYellowTang` so custom pectoral fin meshes inherit species shading. Lifted the muddy dark-navy belly with cool cyan-blue sand bounce and iridescent cobalt scale sheen while preserving the jet-black palette band and warming the canary tail.
- **Sailfin Tang Marine Wrap & Universal Corneal Eye Catchlights** (`webgpu-species-polish.ts`, `webgpu-fish-shading.ts`): Added subtle cool marine edge wrap & upward sand bounce on `desjardins-sailfin-tang`, boosted aragonite-tinted belly bounce across all swimming fish, and added crisp overhead corneal catchlights on `FISH_EYE` materials.

## Measured Pigment & Shadow Results (`1440×900` CSS @ `2×`, Native WebGPU)

| Metric | Max Before (`ddd1a9c`) | Max After | Standard Before | Standard After |
| --- | ---: | ---: | ---: | ---: |
| Yellow Tang mean RGB (`R − G`) | `(109.1, 122.9, 31.0)` (`-13.8`, olive) | **`(157.3, 155.4, 52.6)` (`+1.9`, canary)** | `(109.0, 122.8, 31.0)` (`-13.8`) | **`(157.3, 155.4, 52.7)` (`+1.9`)** |
| Yellow Tang shadow `p10` luma | `0.249` | **`0.456`** | `0.250` | **`0.457`** |
| Blue Tang body RGB | `(24.1, 60.4, 172.4)` | **`(24.3, 78.9, 185.5)`** | `(23.9, 60.2, 171.6)` | **`(24.2, 78.6, 184.6)`** |

## Comparison Captures

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800`)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350`)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/webgpu-species-polish.test.ts src/rendering/scene/webgpu-fish-shading.test.ts` — 7/7 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): 0 console errors/warnings on Max and Standard
