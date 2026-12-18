# Realistic Tang Pectoral Rowing & Smooth Gait Damping — Before/After WebGPU Comparison

Branch: `fix/realistic-tang-pectoral-rowing` (from `main` @ `8c5d7a5`)
Viewport: `1440×900 @ 2×`, native WebGPU, `prefers-reduced-motion: no-preference`, captured live then paused cleanly.

## Captures

- `comparison-max.png` — Side-by-side WebGPU Max (`?reefQuality=max`): `main` vs PR 4.
- `comparison-standard.png` — Side-by-side WebGPU Standard (`/`): `main` vs PR 4.
- `comparison-tang-fins-max.png` — Close-up 1:1 Retina crop of the Yellow Tang & Blue Tang pectoral fin poses in WebGPU Max.

## Measured Pectoral & Spine Kinematics (`fin-audit.mjs`, 120 frames @ 60 Hz)

| Species | Vertical/Lateral Ratio (`ΔY / ΔX`) | Pectoral Tip Excursion (`ΔX / ΔY / ΔZ`) | Flank-Clip Frames (`x < 0.08`) | Cruise `spine_5` Range | Gait Rate / Damping |
|---|---:|---|---:|---:|---|
| Yellow Tang | `1.36 → 0.44` (**-68%**) | `0.155 / 0.068 / 0.077` (was `ΔY = 0.232`) | `0/120` | `±0.8° → ±1.6°` (**2×**) | Exponentially damped `afterClip` (0 single-frame `exit-stroke` snaps) |
| Blue Tang | `1.19 → 0.40` (**-66%**) | `0.153 / 0.061 / 0.104` (was `ΔY = 0.184`) | `0/120` | `±13.0°` | Speed-coupled `0.84 Hz` hover → `1.45–1.70 Hz` cruise (was fixed `1.65 Hz`) |
| Banggai Cardinalfish | `0.87 → 0.66` (**-24%**) | `0.118 / 0.078 / 0.122` | `0/120` | `±9.6°` | Feathered rowing + gentle hover alternation |
| Ocellaris Clownfish | `0.57 → 0.52` | `0.194 / 0.101 / 0.112` | `0/120` | `±12.0°` | Feathered rowing + gentle hover alternation |
