# AQ-204 Verification Evidence — Legacy Fish GLB Pruning & Backlog Reconciliation

Verification captures confirming identical WebGPU Max and WebGL fallback rendering at `1440×900` and `402×874` with zero console errors after pruning `36.7 MiB` of unreferenced legacy/noncommercial GLB duplicates.

## Captures

| File | Description |
| --- | --- |
| `before-webgpu-1440x900.jpg` | Baseline `origin/main` WebGPU Max (`1440×900`, 2× DPR) prior to legacy GLB pruning |
| `after-webgpu-1440x900.jpg` | `AQ-204` WebGPU Max (`1440×900`, 2× DPR) after removing `36.7 MiB` of dead GLBs — identical appearance, zero console errors |
| `after-webgl-1440x900.jpg` | `AQ-204` WebGL fallback (`?renderer=webgl`, `1440×900`) — all fallback models (`candidate-real-tang.glb`, `splat-fish/*.glb`, etc.) intact, zero console errors |
| `after-mobile-402x874.jpg` | `AQ-204` mobile WebGPU (`402×874`, 2× DPR) — zero console errors |
