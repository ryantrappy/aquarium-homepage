# PR #95 — Secondary Coral Material Polish (WebGPU, Rebased on #96)

## Summary
Rebased cleanly onto current `main` (`c2a2152`, including `#96`'s updated coral crown geometry, baked `sky` exposure, corallite grain, and individual tentacle motion) and recaptured on both WebGPU Max and Standard:

1. **Montipora Plate (`src/rendering/scene/webgpu-coral-tissue.ts`, `shadePlate`)**:
   - Picks out the pale rose-ivory calcifying growth margin along thin outer plate lips with rim SSS.
2. **Hammer Coral (`src/rendering/scene/webgpu-coral-tissue.ts`, `shadeHammer`)**:
   - Preserves `#96`'s `tentacleDetail(map)` grain/stripe and baked `sky = attribute('exposure', 'float')` crown occlusion while adding juicier translucent tip SSS (`tipGlowTint`, softer roughness `.54/.36`, wider rim exponent `1.75`).
3. **Rose BTA Anemone (`src/rendering/scene/webgpu-coral-tissue.ts`, `shadeTentacles`)**:
   - Preserves `#96`'s green torch base (`vec3(.139, .208, .043)`), freckles, and `sky` exposure while warming the Rose BTA inner base (`vec3(.44, .215, .195)`) so the shadow pocket between tentacles reads as living fleshy rose tissue.
4. **Lagoon Chalice (`src/rendering/scene/webgpu-terrace.ts`)**:
   - Replaces noisy high-contrast camo with fleshy cerulean-aqua vesicles over deep indigo-slate folds and heightened subsurface scattering (`sssStrength *= 1.15`).

## Native WebGPU Comparisons (`main @ c2a2152` → `feat/webgpu-secondary-coral-polish`)

### WebGPU Max (`?reefQuality=max`, `2880×1800`)
![WebGPU Max comparison](./comparison-max.png)

### WebGPU Standard (`/`, `2160×1350`)
![WebGPU Standard comparison](./comparison-standard.png)

## Verification
- `npm run typecheck` — passed
- `npm test` — all 113 test files passed (including `webgpu-secondary-coral-polish.test.ts`)
- `npm run build` — passed
- Native WebGPU (`data-renderer="webgpu"`) visually inspected on `#96`'s current hammer & rose anemone geometry across both Max and Standard with zero console errors.
