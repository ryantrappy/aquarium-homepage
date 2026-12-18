# Fish Smooth Angular Kinematics — Before/After WebGPU Comparison

Branch: `feat/smooth-fish-angular-kinematics` (from `main` @ `8c5d7a5`)
Viewport: `1440×900 @ 2×`, native WebGPU, `prefers-reduced-motion: no-preference`, captured at `t ≈ 5.0 s` live swimming then paused.

## Captures

- `comparison-max.png` — Side-by-side WebGPU Max (`?reefQuality=max`): `main` vs PR 1.
- `comparison-standard.png` — Side-by-side WebGPU Standard (`/`): `main` vs PR 1.

## 60-Second Full-Reef Mesh Simulation Kinematics (3,600 steps @ 60 Hz)

| Species | Yaw Jerk Spikes (`>15 rad/s²`) | Max Yaw Accel (`rad/s²`) | Pitch Jerk Spikes (`>6 rad/s²`) | Max Pitch (`°`) |
|---|---:|---:|---:|---:|
| Desjardini Sailfin Tang | `53 → 3` (**-94%**) | `147 → 28` (**-81%**) | `58 → 4` (**-93%**) | `76° → 51°` |
| Blue Tang | `106 → 5` (**-95%**) | `197 → 81` (**-59%**) | `92 → 9` (**-90%**) | `73° → 33°` |
| Yellow Tang | `116 → 8` (**-93%**) | `160 → 89` (**-44%**) | `124 → 4` (**-97%**) | `25° → 31°` |
| Copperband Butterflyfish | `45 → 0` (**-100%**) | `83 → 8` (**-90%**) | `49 → 0` (**-100%**) | `38° → 58°` |
| Flame Angelfish | `207 → 1` (**-99.5%**) | `175 → 100` (**-43%**) | `177 → 2` (**-98.9%**) | `50° → 46°` |
| Six-Line Wrasse | `328 → 3` (**-99.1%**) | `415 → 80` (**-81%**) | `320 → 6` (**-98.1%**) | `66° → 53°` |
| Tailspot Blenny | `378 → 0` (**-100%**) | `— → 12` | `227 → 0` (**-100%**) | `— → 25°` |
| Blue-Green Chromis | `307 → 18` (**-94%**) | `93 → 73` | `24 → 5` (**-79%**) | `32° → 33°` |
