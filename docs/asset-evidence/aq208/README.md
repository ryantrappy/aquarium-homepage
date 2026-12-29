# AQ-208 Visual Evidence — Opt-In Category-Based Reef Territory Zoning

Verification captures comparing unzoned roaming (`territoryZoning=off`) against opt-in category reef territories (`territoryZoning=on`) on live Chromium WebGPU (`?reefQuality=max`, 2× DPR) at `1440×900` and `402×874` using categorized services (`Home` → Left island, `Infra` → Central arch, `Media` → Right island, plus `Pi-hole` Ocellaris clownfish tagged `Home` to verify habitat-bound resident exemption).

## Captures

| File | Description |
| --- | --- |
| `before-unzoned-1440x900.jpg` | `territoryZoning=off` (`1440×900`, WebGPU Max) — services in `Home`, `Infra`, and `Media` cruise across arbitrary sides of the reef |
| `after-zoned-1440x900.jpg` | `territoryZoning=on` (`1440×900`, WebGPU Max) — `Home` (Home Assistant, Frigate) cruises over Left island, `Infra` (Proxmox, Grafana) holds near Central arch, `Media` (Jellyfin, Plex) cruises over Right island, while `Pi-hole` (Ocellaris clownfish, `Home`) remains nestled in its right-front rose BTA anemone |
| `after-settings-territory-1440x900.jpg` | Settings modal Tank interaction section showing the accessible `Category reef territories` toggle and live region mapping legend (`Home → Left island · Infra → Central arch · Media → Right island`) |
| `after-mobile-zoned-402x874.jpg` | Mobile responsive WebGPU verification (`402×874`, 2× DPR, `territoryZoning=on`) with zero console errors |
