# Smooth Mesh Routes & Wall Sliding — Before/After WebGPU Comparison

Branch: `feat/smooth-mesh-routes-and-wall-sliding` (from `main` @ `8c5d7a5`)
Viewport: `1440×900 @ 2×`, native WebGPU, `prefers-reduced-motion: no-preference`, captured at `t ≈ 5.0 s` live swimming then paused.

## Captures

- `comparison-max.png` — Side-by-side WebGPU Max (`?reefQuality=max`): `main` vs PR 2.
- `comparison-standard.png` — Side-by-side WebGPU Standard (`/`): `main` vs PR 2.

## 60-Second Full-Reef Mesh Simulation Kinematics (3,600 steps @ 60 Hz)

| Species | Hard `speed = 0` Stops (`STOP0`) | Wall-Freeze Frames (`freezeMove`) | Avg Route Waypoints (`wp`) | Yaw Jerk Spikes (`>15 rad/s²`) |
|---|---:|---:|---:|---:|
| Blue Tang | `1 → 0` | `100 → 30` (**-70%**) | `4.6 → 2.0` | `106 → 85` (**-20%**) |
| Copperband Butterflyfish | `1 → 0` | `72 → 6` (**-92%**) | `5.3 → 3.0` | `45 → 28` (**-38%**) |
| Flame Angelfish | `1 → 0` | `287 → 42` (**-85%**) | `6.0 → 2.6` | `207 → 137` (**-34%**) |
| Desjardini Sailfin Tang | `1 → 0` | `320 → 293` (**-8%**) | `3.4 → 2.4` | `53 → 66` |
| Yellow Tang | `1 → 0` | `55 → 87` | `2.0 → 2.0` | `116 → 38` (**-67%**) |
| Lyretail Anthias | `1 → 0` | `154 → 62` (**-60%**) | `2.8 → 2.0` | `110 → 59` (**-46%**) |
| Six-Line Wrasse | `1 → 0` | `300 → 199` (**-34%**) | `2.7 → 2.8` | `328 → 69` (**-79%**) |
| Blue-Green Chromis | `0 → 0` | `4 → 5` | `2.0 → 2.0` | `307 → 90` (**-71%**) |
