# Natural Large-Fish Pacing & Avoidance — Before/After WebGPU Comparison

Branch: `feat/natural-large-fish-pacing-and-avoidance` (from `main` @ `8c5d7a5`)
Viewport: `1440×900 @ 2×`, native WebGPU, `prefers-reduced-motion: no-preference`, captured at `t ≈ 5.0 s` live swimming then paused.

## Captures

- `comparison-max.png` — Side-by-side WebGPU Max (`?reefQuality=max`): `main` vs PR 3.
- `comparison-standard.png` — Side-by-side WebGPU Standard (`/`): `main` vs PR 3.

## 60-Second Full-Reef Mesh Simulation Telemetry (3,600 steps @ 60 Hz)

| Species | Cruise Speed (`m/s`) | Camera End-On Time (`endOn`) | Max Pitch (`°`) | Wall-Freeze Frames (`freezeMove`) |
|---|---:|---:|---:|---:|
| Desjardini Sailfin Tang | `0.996 → 0.591` (**-41%**) | `43% → 24%` (**-44%**) | `76° → 39°` (**-49%**) | `320 → 253` (**-21%**) |
| Blue Tang | `1.361 → 0.802` (**-41%**) | `26% → 20%` (**-23%**) | `73° → 34°` (**-53%**) | `100 → 128` |
| Yellow Tang | `0.636 → 0.636` | `22% → 14%` (**-36%**) | `25° → 24°` | `55 → 104` |
| Flame Angelfish | `0.700 → 0.546` (**-22%**) | `45% → 41%` (**-9%**) | `50° → 30°` (**-40%**) | `287 → 28` (**-90%**) |
| Six-Line Wrasse | `1.020 → 0.702` (**-31%**) | `30% → 22%` (**-27%**) | `66° → 49°` | `300 → 108` (**-64%**) |
