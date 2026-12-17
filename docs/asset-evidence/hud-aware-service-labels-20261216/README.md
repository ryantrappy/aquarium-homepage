# PR 10 — HUD-Aware Service Labels & Off-Viewport Anchor Hiding

## Summary
Ensures floating fish and sand-bed invertebrate service captions never collide with fixed HUD chrome or disappear unnecessarily near HUD controls across both desktop (`1440×900`) and portrait mobile (`402×874`) viewports:

1. **Full fixed-HUD obstacle measurement (`src/rendering/scene/fish-label-layout.ts`, `src/rendering/scene/aquarium.ts`)**:
   - Added `collectHudObstacleRects` querying the `.page-shell, main` scope for all compact fixed HUD chrome (`.aquarium-zoom-controls`, `.aquarium-controls`, `.aquarium-thermometer`, `.fish-inspect-card`, `.fps-counter-badge`, `.disk-reservoir`) with a `10 px` breathing margin (`HUD_OBSTACLE_MARGIN_PX`), replacing the previous `hostEl`-only query that missed `.aquarium-controls`, `.aquarium-thermometer`, `.fish-inspect-card`, and `.disk-reservoir`.
   - Added a `MutationObserver` on the scene host and `.page-shell` scheduling a debounced `requestAnimationFrame(() => positionLabels(true))` whenever HUD controls mount or unmount (such as `.aquarium-zoom-controls` on `status === 'ready'` or `.fish-inspect-card` on fish inspection), cleanly disconnected and cancelled in `dispose()`.
2. **HUD-aware side & above-body label escape (`src/rendering/scene/fish-label-layout.ts`)**:
   - When a service caption or its body overlaps a fixed HUD obstacle (`__ui_chrome_*`), `resolveLabelDeconflicts` now searches beside the body and directly above the body before falling back to hiding — rescuing bottom-left sand invertebrate captions (like the Emerald Crab above `.aquarium-zoom-controls` on `402×874`) cleanly clear of the zoom bar instead of dropping the label.
3. **Hide unspawned off-viewport service anchors (`src/rendering/scene/aquarium.ts`)**:
   - When a service species is omitted from the active viewport (for example, a cave-bound Snowflake Moray Eel omitted on narrow `402×874` portrait viewports), `positionLabels` now hides its unpositioned DOM anchor via `applyFishLinkVisibility` instead of leaving an orphaned label floating at `(0, 0)` over the top-left thermometer.

## Native WebGPU Comparisons (UI Visible, `prefers-reduced-motion: reduce`)

### WebGPU Max (`?reefQuality=max` — `1440×900` @ 2× & `402×874` @ 3×)
![WebGPU Max comparison](./comparison-max.png)

### WebGPU Standard (`/` — `1440×900` @ 2× & `402×874` @ 3×)
![WebGPU Standard comparison](./comparison-standard.png)

## Measured HUD Clearance (`main @ ddd1a9c` → `fix/hud-aware-service-labels`)

| Viewport & Tier | Before (`main @ ddd1a9c`) | After (`fix/hud-aware-service-labels`) |
| --- | --- | --- |
| `1440×900` WebGPU Max (`2880×1800`) | `0` static overlaps (missing `.aquarium-controls` / `.aquarium-thermometer` / `.fish-inspect-card` obstacles) | `0` overlaps across all 3 mounted HUD regions; all 6 HUD selectors tracked dynamically |
| `1440×900` WebGPU Standard (`2160×1350`) | `0` static overlaps (missing sibling HUD obstacles) | `0` overlaps across all 3 mounted HUD regions; all 6 HUD selectors tracked dynamically |
| `402×874` WebGPU Max (`804×1748`) | **1 HUD overlap** (`"Eel test"` stuck at `(-4, 34)` over thermometer) + Emerald Crab `"test"` caption hidden over zoom bar | **0 HUD overlaps** (`"Eel test"` cleanly hidden; Emerald Crab `"test"` rescued `18 px` above zoom bar) |
| `402×874` WebGPU Standard (`603×1311`) | **1 HUD overlap** (`"Eel test"` over thermometer) + Emerald Crab caption hidden | **0 HUD overlaps** (`"Eel test"` hidden; Emerald Crab `"test"` rescued `18 px` above zoom bar) |

## Verification
- `npm run typecheck` — passed
- `npx vitest run src/rendering/scene/fish-label-layout.test.ts src/rendering/scene/aquarium-lifecycle.test.ts src/components/AquariumScene.test.tsx` — 140/140 passed (including 4 new HUD-aware deconfliction tests)
- `npm run build` — passed
- Native WebGPU (`data-renderer="webgpu"`) verified visually on both Max and Standard across both `1440×900` and `402×874` with zero console errors.
