# Recessed Smoked-Glass Unavailable Thermometer Polish (`AQ-15.2`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ad8b6ec`, UI visible) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Visual & Accessibility Summary

- **Quiet Smoked Marine Acrylic When Unavailable**: Replaces the bright white border, pale grey LCD slab, and opaque beige metal block on `.aquarium-thermometer.is-unavailable` with a softly recessed (`opacity: 0.52`) dark smoked marine acrylic bezel and brushed gunmetal-slate compartment that blends naturally against the dark top-left waterline.
- **Honest Status & High-Contrast Support**: `--.- °C`, `PACKAGE ID 0`, and `UNAVAILABLE` remain legible in cool aqua-silver over the smoked glass; `@media (prefers-contrast: more)` and `@media (forced-colors: active)` restore full opacity (`opacity: 1`).
- **Live Hardware Readings Untouched**: `is-fresh`, `is-stale`, Settings placement/sensor selectors, DOM structure, ARIA announcements, and `pointer-events: none` remain completely unchanged.

## Comparison Captures (UI Visible)

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800` framebuffer)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350` framebuffer)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/lib/thermometer-settings.test.ts src/components/AquariumScene.test.tsx src/components/ServiceManager.test.tsx` — 70/70 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): verified `data-status="unavailable"`, computed `opacity: 0.52`, 0 console errors/warnings on Max and Standard
