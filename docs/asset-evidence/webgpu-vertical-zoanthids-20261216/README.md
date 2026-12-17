# PR #93 — Sun-Gated Vertical Zoanthid Patches (WebGPU, Rebased on #96)

## Summary
Reconciled with `#96` (`main @ c2a2152`) and reverted the `reef-growth.ts` geometry inset change after measuring actual crown burial across all 6 `POLYP_SITES`:

1. **Real-geometry crown burial verification (kept `main`'s `0.05 × size` inset & `0.68 × size` height)**:
   - Because `Coral_09` and `Coral_19` are only `0.20 m` tall in local space, the earlier `-0.065 × size` / `0.58 × size` change increased buried polyp crowns (`uv1.x > 0.35`) dramatically across all 6 wall patches:
     - `patch_0`: `11.3% → 34.6%` buried
     - `patch_1`: `27.9% → 73.0%` buried
     - `patch_2`: `40.3% → 61.7%` buried
     - `patch_3`: `8.7% → 51.9%` buried
     - `patch_4`: `8.8% → 28.4%` buried
     - `patch_5`: `79.0% → 95.6%` buried (max clearance dropped to `1.17 cm`)
   - Reverting `reef-growth.ts` preserves all wall crowns unburied, restores `reef-fresh.test.ts` without weakening its inset assertion, and isolates this PR strictly to WebGPU zoanthid shading.
2. **Reconciled `shadeZoanthids` with `#96` (`src/rendering/scene/webgpu-coral-tissue.ts`)**:
   - Preserves `#96`'s `map: DataTexture` corallite grain (`corallites(map, .014)`), `#96`'s refined `center`/`fringe`/`eye`/`lip` palette, and `#96`'s baked `sky = attribute('exposure', 'float')` crown exposure.
   - Adds `evaluateZoanthidSunGate` (`smoothstep(-0.28, 0.46, up)` → `[0.22, 1.0]`), replaces the un-gated `.37` stalk emission floor with `column.oneMinus().mul(.14).mul(sunGate)`, and lifts oral discs slightly into fleshy plum-indigo.

## Native WebGPU Comparisons (`main @ c2a2152` → `fix/webgpu-vertical-zoanthid-patches`)

### WebGPU Max (`?reefQuality=max`, `2880×1800`)
![WebGPU Max comparison](./comparison-max.png)

### WebGPU Standard (`/`, `2160×1350`)
![WebGPU Standard comparison](./comparison-standard.png)

## Verification
- `npm run typecheck` — passed
- `npm test` — all 113 test files passed (including unmodified `reef-fresh.test.ts` and `webgpu-zoanthid-grounding.test.ts`)
- `npm run build` — passed
- Native WebGPU (`data-renderer="webgpu"`) visually inspected on both Max and Standard with zero console errors.
