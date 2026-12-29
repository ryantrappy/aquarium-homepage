# AQ-198 Visual Evidence — Diurnal Actinic Night & Feeding-Response Coral Polyp Behaviors (WebGPU)

Verification captures comparing `origin/main` (`c17ad98`) against `feat/aq198-diurnal-feeding-corals` on live Chromium WebGPU (`?reefQuality=max`, 2× DPR) at `1440×900` and `402×874`.

## Captures

| File | Description |
| --- | --- |
| `before-daylight-1440x900.jpg` | Baseline `origin/main` resting Daylight (`1440×900`, WebGPU Max) |
| `after-daylight-1440x900.jpg` | `AQ-198` resting Daylight (`1440×900`, WebGPU Max) — bit-identical resting Daylight parity (`nightMotion = 0`, `feedingPuff = 0`) |
| `after-feeding-1440x900.jpg` | `AQ-198` Daylight active Plankton feeding (`1440×900`, WebGPU Max) — LPS tentacles puff, sway with gentle food-centroid reach, and exhibit translucent feeding vitality |
| `before-actinic-1440x900.jpg` | Baseline `origin/main` Actinic Night (`1440×900`, WebGPU Max) — static daytime polyp posture |
| `after-actinic-1440x900.jpg` | `AQ-198` Actinic Night (`1440×900`, WebGPU Max) — full nocturnal polyp shift with zero console errors |
| `before-lps-actinic-crop.jpg` / `after-lps-actinic-crop.jpg` | Macro crops of left LPS cluster (Torch, Hammer, Acan) comparing static baseline vs sparse nocturnal sweeper tentacles, emerald-tipped biofluorescence, and translucent beaded Acan nocturnal feeder-tentacle rings |
| `before-zoa-actinic-crop.jpg` / `after-zoa-actinic-crop.jpg` | Macro crops of central arch Zoanthid colonies comparing wide-open daytime discs vs cupped nocturnal buds exposing calyx undersides with glowing neon oral mouths peeking through |
| `after-mobile-actinic-402x874.jpg` | Mobile responsive WebGPU verification (`402×874`, 2× DPR, Actinic Night) with zero console errors |

## Real-World Photographic Reference Comparison

Checked against macro nocturnal reef aquarium photography (420–460 nm actinic illumination):
- **Zoanthid nocturnal closure:** Real zoanthid colonies curl their skirts inward into rounded buds at night, hiding most of the oral disc while exposing the matte underside calyx and a small central mouth opening. Our per-vertex `polypClose` displacement cups every polyp cleanly around its crown normal without stalk detachment while keeping a subtle neon oral mouth glow visible.
- **Acan (*Micromussa lordhowensis*) nocturnal feeder tentacles:** Under actinic night lighting, Acans puff their fleshy rims and extend rings of translucent, beaded white-cyan feeder tentacles around each corallite mouth. Our shader boosts the ring of translucent beaded tips and gently lifts the rim without washing out the deep crimson body.
- **Torch (*Euphyllia glabrescens*) & Hammer (*Fimbriaphyllia*) nocturnal sweepers:** A sparse subset (~22%) of nocturnal tentacles elongate past the main canopy with heightened biofluorescent tips. After an initial render pass where Hammer mint lobes looked slightly bright under bloom, we tuned Hammer nocturnal fluorescence (`+11%` base, emerald-green sweeper tips) to preserve 3D lobe contrast while keeping crisp elongated torch sweepers.
