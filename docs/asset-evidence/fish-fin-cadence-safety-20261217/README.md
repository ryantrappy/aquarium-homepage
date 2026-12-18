# Fish Fin Cadence, Body-Flex Continuity & Flank Safety Evidence (2026-12-17)

Side-by-side live native **WebGPU** comparisons (`1440×900 @ 2×`, `prefers-reduced-motion: no-preference`, full 21-inhabitant user roster, `t = 5.0 s` paused, 0 console errors) against `main` (`8c5d7a5`).

## Comparisons

- [`comparison-max.png`](comparison-max.png) — WebGPU Max (`?reefQuality=max`)
- [`comparison-standard.png`](comparison-standard.png) — WebGPU Standard (`/`)

## Objective Telemetry (Before `main` vs After)

### 1. Body-Length-Normalized Swim Clip Cadence (Cruise)

| Species | Body Length | Before (`main`) | After | Delta |
| --- | ---: | ---: | ---: | ---: |
| `desjardins-sailfin-tang` | 1.44 | 2.90× | 0.95× | -67% |
| `blue-tang` | 1.08 | 3.26× | 1.30× | -60% |
| `yellow-tang` | 0.78 | 2.99× | 1.35× | -55% |
| `copperband-butterflyfish` | 0.78 | 1.70× | 0.90× | -47% |
| `flame-angelfish` | 0.45 | 2.22× | 1.49× | -33% |
| `blue-green-chromis` | 0.36 | 2.71× | 1.89× | -30% |
| `ocellaris-clownfish` | 0.36 | 1.43× | 1.34× | -6% |
| `lyretail-anthias` | 0.30 | 3.25× | 2.32× | -29% |

### 2. Body-Flex Shader Frequency Continuity (`blue-tang`, `swim ↔ idle` transitions)

| Metric | Before (`main`) | After | Delta |
| --- | ---: | ---: | ---: |
| Peak single-frame `Δf` | 1.85 Hz | 0.095 Hz | -95% |
| Abrupt `> 0.5 Hz` single-frame cliffs | 3 | 0 | -100% |

### 3. Outside-Turn Pectoral Flank Clearance (Non-Override GLBs, `turnCurvature = 1`, 120 frames)

| Species | Min Outer Tip `\|x\|` Before | Min Outer Tip `\|x\|` After | Delta |
| --- | ---: | ---: | ---: |
| `copperband-butterflyfish` | 0.1008 | 0.1241 | +23% |
| `flame-angelfish` | 0.1050 | 0.1284 | +22% |
| `blue-green-chromis` | 0.1195 | 0.1397 | +17% |

### 4. Smooth 60 Hz `LOD0` Depth Coverage (`1440×900`, camera depth `6.5–13.0 m`)

| Species | Before (`main`) | After |
| --- | ---: | ---: |
| `desjardins-sailfin-tang` | 85% | 100% |
| `blue-tang` | 44% | 100% |
| `yellow-tang` | 44% | 100% |
| `copperband-butterflyfish` | 44% | 100% |
| `flame-angelfish` | 44% | 67% |
| `ocellaris-clownfish` | 44% | 67% |
