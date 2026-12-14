# Choosing between the two reef renderers

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-149
Owner: @root
Updated: 2026-12-13
Upstream: docs/requirements.md, docs/rendering.md, docs/photorealism-budgets.md
Downstream: src/components/AquariumScene.tsx, src/rendering/scene/webgpu.ts, src/rendering/scene/webgpu-lighting.ts, src/rendering/scene/aquarium.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Local measurements. Backlog controls acceptance.
> - **Summary**: Matched production captures, browser timing and recovery checks for AQ-149.

[PR 67](https://github.com/ryantrappy/aquarium-homepage/pull/67) keeps the WebGL renderer. [PR 68](https://github.com/ryantrappy/aquarium-homepage/pull/68) adds WebGPU and carries PR 67's optimized WebGL path as a fallback. Each targets main at `3f0978d`. Choose one.

## Appearance

![WebGL beside WebGPU, with full tank views and native blue tang and hammer coral crops](comparison.png)

Captured the two builds at the same reduced-motion pose after the five example fish loaded. The controls were hidden for both captures. WebGPU shows finer reflections at the waterline, lighter blue and pink branch tips and a brighter hammer edge. WebGL has deeper purple and more saturated green in the colonies. The surfaces respond differently to shading and transparency. The mean absolute RGB difference was 10.77 of 255 across the overview and 9.64 after one zoom step. The fish and coral assets are unchanged.

## Timing with motion enabled

Built the two branches in production mode. The WebGL build is `097d164` and WebGPU is `2562cec`. Used fresh headless Chrome 158 launches with GPU acceleration on the same Apple M4. The native adapter reported Apple Metal with the fallback flag off. Both builds used `/?reefQuality=max`, five service fish, a 1440 × 900 CSS viewport and a 2880 × 1800 drawing buffer. After the rendered state and five links appeared, waited 2.8 seconds and 24 animation frames, then sampled 180 consecutive requestAnimationFrame intervals per run. No WebGPU or WebGL instrumentation was active during timing.

Each normal batch alternated WebGL, WebGPU, WebGPU, WebGL. Each row below includes 360 intervals per renderer, except for the combined row which has 720. The 95th percentile uses the nearest rank.

| Chrome scheduling | WebGL mean | WebGPU mean | WebGL p95 | WebGPU p95 |
| --- | ---: | ---: | ---: | ---: |
| First batch A/B | 33.33 ms | 33.33 ms | 33.4 ms | 33.4 ms |
| Repeat E/F | 52.41 ms | 37.31 ms | 83.3 ms | 50.1 ms |
| Combined | 42.87 ms | 35.32 ms | 66.7 ms | 50.0 ms |

Mean frame interval fell **17.6%** across both normal batches. Intervals above 45 ms fell from 317 to 101. Median intervals were close at 33.4 and 33.3 ms. The first batch stayed near 30 Hz for both builds. The repeat ran under slower conditions and produced the difference. These results include browser scheduling and host load. They do not establish sustained 60 fps, native M3 Air performance or a general speedup across devices. The [earlier WebGL measurements](../reef-webgl-20261213/README.md) used a different baseline and session.

A separate diagnostic batch C/D used `--disable-frame-rate-limit` and `--disable-gpu-vsync`, with WebGPU first and last. WebGPU averaged 15.30 ms and WebGL 49.46 ms. The two WebGPU runs also had isolated 746.9 and 328.6 ms intervals. Uncapped callbacks can run ahead of presentation. This batch is excluded from the displayed performance comparison. [All recorded intervals](frames.json) use milliseconds and are keyed by renderer and run letter.

## Runtime checks

- Typecheck, script syntax checks, production build and all 1,198 tests across 93 files passed.
- Checked native WebGPU at Max and Standard. Confirmed the native canvas, GPU submissions, changes in fish link positions, five links, stable paused and reduced-motion captures, Resume, zoom, Services and Settings. The adaptive Standard path reduced its resolution under load.
- After a paused zoom reset, the sampled link returned to the same screen coordinate. A repeat capture differed by 1.72 of 255 mean absolute RGB. Continuous paused captures without zoom stayed identical.
- The draw trace found one main scene draw sequence, one shaft pass and one final composite per frame, with a separate shadow refresh every fourth frame on Max.
- Simulated a missing browser API, a denied adapter and device loss. Each recovered to WebGL, with service links and controls available. Explicit `?renderer=webgl` also passed. The current services and pause state survive recovery. A fresh scene resets camera and simulation time.
- On this build the lazy WebGPU module was 636 kB before compression and 179 kB gzipped. The native implementation adds shader maintenance and uses a shared cube capture for the side glass and water. No Blender edits or deployment.
