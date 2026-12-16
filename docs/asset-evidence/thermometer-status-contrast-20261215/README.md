# Unavailable Thermometer Status Contrast Fix (`AQ-15.2`)

Follow-up fix for review feedback on merged PR #86 (`5d79138`). Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ 5d79138`, UI visible) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Changes (`src/styles/aquarium.css`)

- **Dim Only Decorative Hardware**: Removed `opacity: .52` from `.aquarium-thermometer.is-unavailable` so the LCD readout and status badge are no longer faded. Dimmed only the decorative acrylic shell border/fill, `.thermometer-top-latch` (`opacity: .46`), and `.thermometer-metal-block` (`opacity: .44`).
- **Full-Opacity High-Contrast Status & Readout**: Kept `.thermometer-lcd-pane` (`rgba(8, 22, 32, .86)` → `rgba(4, 14, 22, .80)`), `.lcd-segment.is-lit`, `.thermometer-sensor-tag`, and `.thermometer-status-annunciator.is-unavailable` (`background: rgba(3, 11, 18, .96)`, `color: #f6fbfc`) at `opacity: 1`.
- **High-Contrast / Forced-Colors Media**: Updated `@media (prefers-contrast: more), (forced-colors: active)` to restore `opacity: 1` on `.thermometer-top-latch` and `.thermometer-metal-block`.

## Measured Legibility Against the Bright Waterline (`1440×900` CSS @ `2×`)

| Region | WebGPU Max Before (`opacity: .52`) | WebGPU Max After (`status opacity: 1`) | WebGPU Standard Before | WebGPU Standard After |
| --- | ---: | ---: | ---: | ---: |
| `UNAVAILABLE` badge (est. WCAG contrast) | `4.18:1` (`p10=18.8`, `p99=119.8`) | **`18.98:1`** (`p10=9.8`, `p99=250.0`) | `4.15:1` (`p10=18.9`, `p99=119.4`) | **`18.98:1`** (`p10=9.8`, `p99=250.0`) |
| `PACKAGE ID 0` sensor tag (est. WCAG) | `3.09:1` | **`12.36:1`** | `3.19:1` | **`12.36:1`** |
| `--.- °C` LCD readout (est. WCAG) | `3.31:1` | **`12.68:1`** | `3.28:1` | **`12.68:1`** |
| Brushed metal block mean luma (quietness) | `56.7` | **`51.3`** | `57.1` | **`51.7`** |

## Comparison Captures (UI Visible, Including 1:1 CSS Display Size)

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800` framebuffer)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350` framebuffer)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/lib/thermometer-settings.test.ts src/components/AquariumScene.test.tsx src/components/ServiceManager.test.tsx` — 72/72 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): verified `opacity: 1` on `.aquarium-thermometer` and `.thermometer-status-annunciator.is-unavailable`, `opacity: 0.46` on `.thermometer-top-latch`, `opacity: 0.44` on `.thermometer-metal-block`, crisp legibility at 1:1 display size against the bright waterline, and 0 console errors/warnings on both Max and Standard.
