# WebGPU Species-Specific Photoreal Polish (`AQ-70.10.1`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ad8b6ec`) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Visual Summary

- **Desjardins' Sailfin Tang**: Replaces paper-bright chalky exposure with grounded underwater velvet contrast, crisp dorsal counter-shading, and luminous cyan-gold fin banding.
- **Yellow Watchman Goby (*Cryptocentrus cinctus*)**: Breaks the flat lemon-rubber surface with 4–5 muted olive-ochre dorsal saddle bands, delicate iridescent pale-blue pearlescent cheek/flank flecks, and soft translucent pectoral fins.
- **Snowflake Moray Eel (*Echidna nebulosa*)**: Warms the pale cave cylinder into creamy-ivory wet skin with crisp charcoal-brown dendritic snowflake rosettes, golden-ochre speckles, and glossy wet-mucus highlights scaled to the eel mesh bounds.
- **Copperband Butterflyfish, Flame Angelfish, Royal Gramma & Six-Line Wrasse**: Enriched underwater pigment separation (copper-amber vs pearlescent silver scales, deep fiery vermilion velvet, bi-color iridescence) and wet specular sheen.
- **WebGL Compatibility**: WebGPU-only TSL enhancement (`src/rendering/scene/webgpu-species-polish.ts`); WebGL fallback remains completely untouched.

## Comparison Captures

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800` framebuffer)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350` framebuffer)
- `species-detail-max.png` — 1:1 close-up comparison crops for Sailfin Tang, Yellow Watchman Goby, Snowflake Moray Eel, and Copperband Butterflyfish (WebGPU Max)

## Verification

- `npm run typecheck` — passed (0 errors)
- `npx vitest run src/rendering/scene/webgpu-species-polish.test.ts` — 4/4 passed
- `npm run build` — passed
- Browser console errors/warnings — 0 on both WebGPU Max and WebGPU Standard
