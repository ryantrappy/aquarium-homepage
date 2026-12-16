# Unlinked Display-Only Fish Label Declutter (`AQ-89.1`)

Matched native WebGPU (`data-renderer="webgpu"`) pre-change (`main @ ad8b6ec`, UI visible) vs post-change comparison captures at `1440×900` CSS @ `2×` DPR with `prefers-reduced-motion: reduce`.

## Visual & Interaction Summary

- **Cleaner Living Reef at Rest**: Display-only (`no link`, `.aquarium-fish-link.is-unlinked`) fish captions stay hidden at rest (`opacity: 0; pointer-events: none;`) instead of carpeting foreground corals and sand with 7+ `| no link` pills.
- **Full Discoverability & Accessibility**: Linked service fish pills (`Sonarr`, `Ombi`, `Komodo`, `Paperless`, `radarr`, etc.) remain visible as before; unlinked fish keep their 44×44px native anchor targets, accessible `aria-label`, click/tap inspect card (`.fish-inspect-card`), Services modal entry, and reveal their label on `:hover`, keyboard `:focus-visible` / `:focus-within`, and click acknowledgement.
- **Opt-In Settings Control**: Added a local-storage-persisted `"Always show labels for unlinked fish"` checkbox (`src/lib/label-settings.ts`, SSR-safe mount sync) in Settings (`ServiceManager.tsx`).

## Comparison Captures (UI Visible)

- `comparison-max.png` — WebGPU Max (`?reefQuality=max`, `2880×1800` framebuffer)
- `comparison-standard.png` — WebGPU Standard (`/`, `2160×1350` framebuffer)

## Verification

- `npm run typecheck` — passed
- `npx vitest run src/lib/label-settings.test.ts src/components/AquariumScene.test.tsx src/components/ServiceManager.test.tsx` — 65/65 passed
- `npm run build` — passed
- Live headless Chrome native WebGPU (`data-renderer="webgpu"`): verified 7 unlinked pills at `opacity: 0` at rest, 10 linked pills visible (`0.65`), keyboard focus reveals unlinked caption (`opacity: 1`), 0 console errors/warnings
