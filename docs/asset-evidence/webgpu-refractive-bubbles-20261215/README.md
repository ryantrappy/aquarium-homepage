# WebGPU Refractive Glass-Pearl Micro-Bubbles & Sunlit Plankton Motes (`AQ-43.1`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ad8b6ec`) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with live bubble streams (`prefers-reduced-motion: no-preference`, since reduced motion freezes bubbles at the rock emitter).

## Visual Summary

- **Analytical Refractive Glass-Pearl Bubbles**: Replaces the flat 64×64 hollow white ring sprite on WebGPU with a resolution-independent TSL sphere shader (`src/rendering/scene/webgpu-particles.ts`) featuring a curved dark total-internal-reflection interior, silver-aqua Fresnel rim, crisp upper-left overhead LED specular catchlight, and opposing internal caustic crescent.
- **Per-Bubble Size Variation & Hydrostatic Decompression**: Uses `PointsNodeMaterial.scaleNode` (`instanceIndex` hash + world `center.y` rise) so micro-bubbles vary naturally in size (`0.78×–1.52×`) and expand subtly as they rise toward the surface (`0.88×–1.24×`).
- **Sunlit Plankton / Marine-Snow Motes**: Per-instance organic size variation (`0.68×–1.52×`) and overhead 3-LED light-pool backscatter so motes softly catch warm-aqua glints under the fixtures while staying quiet in shadowed flanks.
- **WebGL Compatibility**: WebGPU-only via `src/rendering/scene/webgpu.ts` `particles()`; WebGL `THREE.Points` / `PointsMaterial` and particle counts/pause-freeze behavior remain completely untouched.

## Comparison Captures

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800` framebuffer)
- `comparison-standard.png` — WebGPU Standard (`/`)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/webgpu-particles.test.ts src/rendering/scene/underwater-optics.test.ts` — 22/22 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`) — 0 console errors/warnings on Max and Standard
