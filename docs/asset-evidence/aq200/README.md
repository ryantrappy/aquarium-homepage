# AQ-200 Visual Evidence — Opt-In Weather Mode (Passing Clouds in Daytime Auto Photoperiod)

Verification captures comparing clear midday Auto photoperiod (`weather=off`) against passing-cloud peak (`weather=on`) on live Chromium WebGPU (`?reefQuality=max`, 2× DPR) at `1440×900` and `402×874`.

## Captures

| File | Description |
| --- | --- |
| `before-auto-clear-1440x900.jpg` | Midday Auto photoperiod (`12:00`), Weather Mode off (`1440×900`, WebGPU Max) — full crisp 16,000 K sunbeams and bright sand/coral caustics |
| `after-auto-cloud-1440x900.jpg` | Midday Auto photoperiod (`12:00`), Weather Mode on at passing cloud peak (`1440×900`, WebGPU Max) — volumetric shafts softened, diffused cloud shadow gliding smoothly across central arch & foreground sand while keeping sunlit flanks and vivid coral readability |
| `after-settings-weather-1440x900.jpg` | Settings modal showing accessible `Weather mode (passing clouds)` `<input type="checkbox" switch>` toggle inside Reef lighting |
| `after-mobile-cloud-402x874.jpg` | Mobile responsive WebGPU verification (`402×874`, 2× DPR, Auto midday passing cloud) with zero console errors |

## Real-World Photographic Reference Comparison

Checked against high-end reef LED Weather Mode (EcoTech Radion / GHL Mitras) and shallow tropical reef cloud-cover photography:
- **Spatial cloud gradient:** Real passing tropical clouds sweep an organic shadow edge across the reef rather than dimming the entire scene flatly. Pairing global key-light/shaft/caustic damping with a localized Gaussian-soft spatial shadow band moving across world X dims central volumetric shafts and diffuses harsh sand caustics while leaving sunlit flanks shimmering naturally.
- **Tuned luminance floor:** After an initial render pass where the global attenuation read slightly subtle under ACES tone mapping, we added a soft sky-facing spatial shadow gradient (`mix(1.0, 0.74, mask)`) and deepened spatial shaft/caustic floors (`0.22` / `0.24`), delivering an unmistakable, serene tropical cloud passage with zero strobing and zero harsh dark drops.
