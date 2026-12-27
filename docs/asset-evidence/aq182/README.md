# AQ-182 — WebGPU Profiling & Frame-Time Optimization Evidence

Measured in live Chrome WebGPU at `1440×900` (2× DPR) and verified for visual parity at `1440×900` and `402×874` (2× DPR) across default 5-fish (`reef-default.json`) and stocked 14-service / 20-inhabitant (`reef-stocked-14.json`) production builds.

## Key Bottlenecks Identified & Fixed
1. **Dead `overview-webgpu.json` culling (`reef-overview.ts`, `webgpu-lighting.ts`)**: `installOverviewIndex` previously bailed out whenever `renderer.getRenderTarget()` was non-null or `surface !== material`, completely bypassing WebGPU's pre-baked `overview-webgpu.json` mask because WebGPU renders its main pass into the offscreen `HalfFloatType` HDR `reef` target. Tagging the primary target (`WEBGPU_MAIN_RENDER_TARGET_TAG`) and accepting converted `NodeMaterial` instances immediately culls **668,129 hidden coral triangles per frame** on Max with zero visual change.
2. **Three WebGPU `VSMShadowMap` `receiveShadow` explosion (`reef-fresh.ts`, `aquarium.ts`)**: Three's WebGPU `VSMShadowMap` renders every object where `castShadow || receiveShadow`, causing ~1.9M non-shadow-casting foreground micro-polyp triangles (torch, hammer, anemone, clam, acan, cushion, zoanthids) to be re-rasterized into the shadow map (`6.67M`–`7.11M` triangles on shadow frames). On WebGPU, those colonies already receive full 3D raytraced occlusion via `visibility-webgpu.bin`; opting them out of `receiveShadow` while keeping sand, live rock, rubble, and tall SPS VSM shadows intact — plus matching the exact `~9.1 cm` penumbra at `1024×1024 / radius 7.5 / 8 blurSamples` (`6×` lower VSM blur bandwidth), skipping fish VSM casting (WebGPU uses 60 Hz analytical `WEBGPU_FISH_SHADOW_SLOTS`), and using a 16-frame shadow refresh cadence on Max — eliminates shadow-frame stalls while preserving `AQ-153` and leaving WebGL untouched.
3. **Standard Retina 4× MSAA cliff (`webgpu.ts`)**: Disabling 4× MSAA on Retina WebGPU displays (`devicePixelRatio >= 1.5`, where `webgpu-lighting.ts` runs its linear-HDR corner AA filter) prevents Standard from crashing down two tiers to `low`.
4. **Post-processing & fragment shader tuning (`webgpu-bloom.ts`, `webgpu-lighting.ts`, `webgpu-depth-optics.ts`, `webgpu-caustics.ts`, `webgpu-surfaces.ts`, `webgpu-rock.ts`)**:
   - Capped selective HDR bloom mip0 width at `<= 720 px` (`1440×900 -> 720×450`, **4× fewer bloom pixels** across all 12 passes).
   - Guarded `reef.setSize`, `shafts.setResolutionScale`, and `bloomPass.setResolutionScale` behind dimension changes.
   - Hoisted `raySlope` and added `panel <= 0.001` & `fade <= 0.001` early-skips + 14-step Bayer-filtered shaft raymarch (`56` effective strata with the ±0.5-texel tent filter).
   - Added `textureLoad`-based open-water early-out (`centerDist < 13.4`) in `applyWebGPUDepthOptics` (~42% fewer full-res depth neighbor fetches with zero extra render target).
   - Reused the 3D visibility texture fetch between `webgpu-surfaces.ts` and `applyWebGPUCaustics`, added single-channel `reefCausticMono` for non-sand surfaces (`3×` fewer `pow()` calls on rock/coral/fish), and guarded rock micro-pore `stoneNoise` behind `fade > 0.01`.
5. **CPU simulation, label, and scene-graph optimizations (`aquarium.ts`, `webgpu-sand.ts`, `reef-fresh.ts`)**:
   - Froze static reef/rock/coral/rubble/sand/backdrop transforms (`freezeStaticMatrixSubtree`), used compact zoanthid tessellation for tiny secondary rock-wall clones (`-128,895` triangles on Max), cached `.fish-name` DOM layout reads to the `~4 Hz` `force` cadence, removed 14 duplicate fish obstacles from `resolveLabelDeconflicts`, and eliminated hot-loop scratch array allocations.
   - Enabled opt-in `?perf=1` production telemetry (`__AQUARIUM_PERF__`) with per-pass timings (`meanPhysicsMs`, `meanLabelsMs`, `meanScenePassMs`, `meanPostPassMs`, `bloomBuffer`, `p50`/`p95`, and single-frame `drawCalls`).

## Measured Before vs. After Matrix (`1440×900`, 2× DPR, WebGPU)

### `__AQUARIUM_PERF__` Per-Pass & Resource Telemetry
| Matrix Cell | Metric | Before (`aq-170`) | After (`aq-182`) | Delta |
| --- | --- | ---: | ---: | --- |
| **Standard × 5-fish** | Settled Quality Tier / Shafts | `low` / `reduced` | **`balanced` / `plane`** | **+1 tier preserved** |
| | MSAA `samples` / Bloom mip0 | `4` / `1080×675` | **`0` / `720×450`** | **No 4× MSAA stall; -56% bloom px** |
| | Mean / p50 / p95 frame interval | `16.66 / 16.7 / 18.6 ms` (at `low`) | **`16.67 / 16.7 / 18.6 ms` (at `balanced`)** | **60.0 fps at higher quality** |
| **Standard × 14+ stocked** | Settled Quality Tier / MSAA | `balanced` / `4× MSAA` | **`balanced` / `0` (corner AA)** | **No 4× MSAA resolve** |
| | Mean / p50 / p95 frame interval | `16.67 / 16.7 / 18.6 ms` | **`16.81 / 16.7 / 18.4 ms`** | **Sustained ~60 fps** |
| **Max × 5-fish (`2880×1800`)** | Main-pass triangles (peak shadow) | `3,366,907` (`6,672,224` peak) | **`2,569,883`** | **-797,024 main (-23.7%); -60%+ shadow** |
| | Bloom mip0 / Shadow refresh rate | `1440×900` / `0.25` | **`720×450` / `0.06`** | **-75% bloom px; 4× fewer shadow refreshes** |
| | Mean frame interval (`__AQUARIUM_PERF__`) | `35.69 ms` (same-window A/B) | **`25.01 ms`** | **-10.68 ms (-29.9%, +43% FPS)** |
| **Max × 14+ stocked (`2880×1800`)** | Triangles (baseline peak -> optimized main) | `7,111,368` peak | **`2,780,611`** | **-60.9% peak triangles** |
| | Bloom mip0 / Shadow refresh rate | `1440×900` / `0.25` | **`720×450` / `0.06`** | **-75% bloom px; 4× fewer shadow refreshes** |

### Controlled Back-to-Back Production rAF A/B (No `?perf=1`, 180–240 Frames, Same Window)
| Cell (`2880×1800` Max) | Baseline (`aq-170`) | Optimized (`aq-182`) | Improvement |
| --- | --- | --- | --- |
| **Max × 5-fish** | `p50: 33.3 ms`, **`7.2%` @ 60 fps** | **`p50: 16.7 ms`, `73.3%` @ 60 fps** | **2× faster median; 10× more 60 fps frames** |
| **Max × 14+ stocked** | `mean: 36.67 ms`, `p50: 33.4 ms`, **`0.0%` @ 60 fps** | **`mean: 33.42 ms`, `p50: 32.4 ms`, `36.1%` @ 60 fps** | **-3.25 ms mean; 0% -> 36.1% @ 60 fps** |

## Matched Visual-Parity Evidence
- `before-standard-1440x900.jpg` / `after-standard-1440x900.jpg`
- `before-max-1440x900.jpg` / `after-max-1440x900.jpg`
- `before-402x874.jpg` / `after-402x874.jpg`
