# Rendering study and main scene

<!-- AGENT_DOC_METADATA
Category: Architecture / Rendering
Status: Active
Authority: Active Architectural Specification
Backlog: AQ-162, AQ-153, AQ-70.6.1, AQ-70.6.2, AQ-149, AQ-148, AQ-147, AQ-146, AQ-77, AQ-5, AQ-38, AQ-12, AQ-34, AQ-13, AQ-70.2, AQ-70.3, AQ-76, AQ-89, AQ-103
Owner: @root
Updated: 2026-12-24
Upstream: docs/requirements.md, docs/design-principles.md
Downstream: src/rendering/scene/aquarium.ts, src/rendering/scene/webgpu.ts, src/rendering/scene/webgpu-surfaces.ts, src/rendering/scene/webgpu-lighting.ts, src/rendering/scene/retina-antialias.ts, src/rendering/scene/light-shafts.ts, src/rendering/scene/water-surface.ts, src/rendering/scene/water-surface.test.ts, src/components/AquariumScene.tsx, src/rendering/proof/*
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: 3D Architecture & Rendering Engine Baseline
> - **Status**: Active Technical Baseline
> - **Authority**: Active Specification
> - **Backlog Reference**: `AQ-5`, `AQ-38`, `AQ-12`, `AQ-103`
> - **Summary**: Three.js scene lifecycle, bounded animation clock, alpha-aware picking, and the bounded underwater surface interface baseline.

Three.js is selected for the first main-scene integration. The application now has the technical baseline described below. The separate `engine-study.html` fixture compares Three.js, Babylon.js and PlayCanvas with the same two animated fish and reef LOD; that fixture reports targets without opening services. Its results and limitations remain separate from main-page evidence.

Root finalized AQ-5 and AQ-38 as **bounded research investigations**. The fixture alone was insufficient for AQ-5 AC #3; root accepted the subsequent main integration's pipeline-capacity evidence separately. This does not complete photorealism, final swimming quality or the 15-species roster.

## Main-scene technical baseline (AQ-12, AQ-34, AQ-13)

`AquariumScene.tsx` dynamically mounts `src/rendering/scene/aquarium.ts` after React mount. It owns one Three.js renderer, loaded resources, listeners and resize observer, with late-load disposal and a native-link fallback on GPU/asset failure. The main scene consumes AQ-35 profiles, AQ-44 per-instance state, and AQ-34 free-water routes: fish now travel, turn and accelerate through the water while their clips articulate, rather than remaining at the fixture's fixed positions. The bounded rAF clock advances behavior, travel, startle and clips with the same simulation steps; pause/hidden time does not become a catch-up jump.

The real reef is arranged into an asymmetric aquascape above textured sand. [`scripts/build-reef-habitat.mjs`](../scripts/build-reef-habitat.mjs) derives the checked-in [`reef-habitat.json`](../src/rendering/scene/reef-habitat.json) from the exact reef GLB SHA-256. The browser transforms those conservative triangle-covering columns and actual substrate approach points, avoiding the original 23-second mount-time extraction. These volumes fill unverified overhang voids. No host anemone, burrow or refuge is invented; candidate grazing locations still require biological/interaction review.

Only `ocellaris-clownfish` and `yellow-tang` currently use rigged models. Other selected species retain their own correct artwork as temporary unrigged previews, identified in link metadata; a blue tang is never displayed as a yellow tang. The same CC BY 4.0 GLBs and notices are used, with an Asset credits link in Settings.

Root's rebuilt main passed all **94 tests**, typecheck and build. Browser review at 1440×900 and 402×874 checked visible travel, exact pause holds, reduced motion, context-loss/native-link fallback, phone resizing, and settings CRUD/reload/restore; the original configuration and exact ETag were restored afterward. Hidden-page suspension is supported by the visibility listener and bounded-clock source/tests, but a deliberate browser hidden→visible transition has **not** yet been exercised.

The former alpha-picking failure—an empty-water corner opening Jellyfin—is repaired. Artwork alpha is decoded once and used to filter sorted ray hits with the texture UV transform and material cutoff. In root's rebuilt stationary laptop check, empty-water `(670,271)` emitted no `Page.windowOpen`; visible blue-tang body `(720,235)` opened configured Jellyfin at `http://trappserv.er:8096/` with `_blank` and `userGesture=true`. Under reduced motion, fish positions stayed unchanged and only Jellyfin acknowledged the action. Five focused mask tests also cover transparent hits passing through to real geometry behind, opaque reef ordering and transformed UV/cutoff behavior. This verifies that concrete empty-water regression; it is not a claim of exhaustive pixel-edge coverage.

Main links retain native actions and signal only the selected instance; label/keyboard activation refreshes occlusion, and body targets recheck the actual pointer point. A 60-rAF-sample main-page observation on the desktop in-app browser measured median **33.3 ms**, p95 **35.0 ms**, maximum **35.4 ms**. These are desktop-host frame intervals, not GPU timings, physical-phone measurements or full-roster performance evidence.

This is a functional technical baseline, not completed realism or all acceptance criteria. The reef remains a coarse/dead scan with baked shading and limited source coverage; the two fish retain approximate fins/materials, and thirteen roster species lack rigged assets. Production-quality fish, a mature living reef, validated interactions, optics, full-roster performance and final accessibility remain open work. Development/review is local-first; the user handles deployment after approved source is pushed.

## Service caption placement (AQ-89)

Native fish links retain their independently projected44px minimum targets. Captions use actual DOM dimensions and the current posed mesh's screen rectangle, including morphs, bone/turn pose and a CPU counterpart of live shader flex. They start immediately below the fish, or beside it at frame edges. The bounded near-first layout tests all foreign service/ambient bodies and visible captions; when no attached clear placement fits, it hides caption ink only. ARIA names, native link actions, focus/occlusion policy and Services access remain available. The caption itself brightens on hover/focus; its redundant rendered tooltip is suppressed to prevent an unchecked second label.

[Source review and cost diagnostics](asset-evidence/aq89/source-review-20261114/README.md) separate full-vertex CPU observations from frame budgets. [Root native acceptance](asset-evidence/aq89/native-e0def59/README.md) completes AQ-89 at e0def59. Subsequent user direction stops further phone checks; visual verification now uses the laptop view only.

## Underwater water-surface interface (AQ-103)

`aquarium.ts` owns the shared scene clock and lifecycle for `createWaterSurface` in [`water-surface.ts`](../src/rendering/scene/water-surface.ts). The surface stays horizontal at configured `surfaceY`; its geometry and shader front/rear/side bounds come from [`glassEnclosureLayout`](../src/rendering/scene/glass-enclosure.ts) and are updated with the enclosure on a responsive layout change.

The vertex height uses the canonical `SURFACE_WAVE_GLSL` field. Fragment normals combine its analytic slope with coherent, phase-warped capillary height gradients, including the warp chain rule and screen-footprint filtering. The underside normal shades the unchanged softened Snell-window/TIR transition; the transmitted fixture ray uses the actual `SUN_DIRECTION` and a bounded tank footprint. Corrected finite sampling of the overview-visible surface found no open Snell window in the sampled range; transmission is therefore reviewed in a separate steeper diagnostic frame, without increasing slope to force it into the overview.

TIR reflection samples a 128-square linear RGBA8 cube captured from the actual static reef at initialization and enclosure-layout revisions. The capture excludes the surface, fish, glass reflectors and atmospheric effects, reuses frozen existing shadow maps, and restores renderer state. It adds six capture renders per revision, with no per-frame capture. This center probe has parallax error and intentionally omits moving fish; it is an approximation to reflected radiance, not full ray tracing. Allocation, setup or capture failure releases the target and retains the analytic fallback. Layout replacement and disposal release old targets.

Dense cellular highlights and high-frequency stripe patterns are intentionally absent. Alpha fades into the backdrop's top color at the rear and inside the side walls; a thin silver-cyan meniscus is placed just inside the front-glass plane. `water-surface.test.ts` covers desktop/narrow geometry, responsive bounds, shader structure, shared time updates, non-interactive raycasting, and resource disposal. Current visual acceptance uses 1440×900 only, per the user’s instruction to stop phone checks. The front-glass meniscus lies outside the normal overview frustum; its bounds and appearance require a separately identified diagnostic view, and must not be inferred from the overview.

## Open the study

From the repository root, start the dev server:

```sh
npx vite --config src/rendering/proof/vite.config.js
```

Open one of these pages; select a different engine from the page menu or change the query parameter:

- `http://127.0.0.1:5189/engine-study.html?engine=three`
- `http://127.0.0.1:5189/engine-study.html?engine=babylon`
- `http://127.0.0.1:5189/engine-study.html?engine=playcanvas`

The isolated Vite config builds both `engine-study.html` and `pipeline-study.html`; it excludes the older `index.html` and prototype entry pages. The engine comparison continues to load `candidate-real-clown.glb`, `candidate-real-tang.glb`, and `candidate-reef.glb`. The separate pipeline page loads the three curated technical review specimens; its purpose, assets, and limits are documented in [the AQ-40 asset pipeline proof](asset-pipeline-proof.md). The engine loader uses build-aware asset URLs so dev and production builds load the same files.

To build the standalone production fixture:

```sh
npx vite build --config src/rendering/proof/vite.config.js --outDir /tmp/aq-engine-study-build --emptyOutDir
```

The verified build contains only `engine-study.html` and three hashed GLBs whose SHA-256 and byte sizes match the checked-in derivatives. See `asset-manifest.json` for those outputs. The combined engine bundles produce Vite's large-chunk advisory; this is not a runtime performance measurement.

## Assets and reproducibility

The two fish and reef scan are CC BY 4.0 technical-study assets. Their creator credit, source listing, license, source hash and modification notes are in [ASSET_NOTICES.md](../src/rendering/proof/ASSET_NOTICES.md). The original 244 MB reef and fish source GLBs are external; a clean checkout can build and open the study without them. The compact derivatives are the exact shared assets loaded in every engine.

[asset-manifest.json](../src/rendering/proof/asset-manifest.json) records source and derivative hashes, bytes, geometry and image counts, Blender version, regeneration commands, decimation measurements, tangent-export repair, and fixture-build outputs. The checked-in fish derivatives are the baseline generated by the script at commit `6545f60`; their pinned commands and reproduced output hashes are in the manifest. Reacquire and hash-check the licensed source before regenerating. The current `rig-candidate.py` contains newer AQ-48 experimental profiles and does not reproduce the shipped baseline outputs. Reef can be regenerated with Blender 5.0.1 and `prepare-reef.py` after reacquiring and hash-checking its licensed source. [validation-report.json](../src/rendering/proof/validation-report.json) contains the full official Khronos glTF Validator 2.0.0-dev.3.10 report. Current results: clown 0 errors/3 warnings/1 info; tang 0/5/5; reef 0/0/0.

### AQ-48 experimental rig profiles

`src/rendering/proof/rig-candidate.py` keeps the `clown` and `tang` aliases and defines four parameter profiles. Only clownfish and yellow tang have source meshes for technical evaluation; banner-hoverer and benthic-percher profiles are unexercised placeholders. The script's current outputs are experimental and must not overwrite the checked-in baseline GLBs.

After reacquiring and verifying each source hash in the manifest, generate review-only candidates outside the repository:

```sh
blender --threads 4 -b --python src/rendering/proof/rig-candidate.py -- /path/to/clownfish.glb /tmp/aq48-improved-clown.glb clown
blender --threads 4 -b --python src/rendering/proof/rig-candidate.py -- /path/to/oxidane_-_yellow_tang.glb /tmp/aq48-improved-tang-v2.glb tang
blender --threads 4 -b --python src/rendering/proof/measure-rig-deformation.py -- /tmp/aq48-improved-clown.glb clown 1,7,13,19,25,31,37,43,49
blender --threads 4 -b --python src/rendering/proof/measure-rig-deformation.py -- /tmp/aq48-improved-tang-v2.glb tang 1,7,13,19,25,31,37,43,49
blender --threads 4 -b --python src/rendering/proof/render-rig-evidence.py -- /tmp/aq48-improved-tang-v2.glb /tmp/aq48-cycle-tang-v2 y 7,31 front,top
blender --threads 4 -b --python src/rendering/proof/render-rig-evidence.py -- /tmp/aq48-improved-tang-v2.glb /tmp/aq48-cycle-tang-v2-close y 19 front
```

`render-rig-evidence.py` accepts `side`, `front`, `top`, and `oblique` views. Use front/top peak-cycle views to expose lateral fin and tail movement; frames 7 and 31 share the same pectoral endpoint, while frame 19 is the opposite endpoint. The recorded tang v2 renders and per-vertex phase comparison are noted on AQ-48. These profiles use authored fin proxies and approximate deformation weights. Numeric reports measure normalized mesh displacement against another pose; they are not anatomical labels, biological motion measurements, or a production-fidelity claim. Generated candidates and review renders remain in `/tmp` until separately reviewed.

Reef geometry counts differ at each stage: source 3,513,714 triangles; saved Blender checkpoint 99,999; exported GLB 99,985. The 5,002-point RMS, p95 and maximum nearest-surface errors are one-way samples computed on the Blender checkpoint only; they are not bounds on the exported GLB or unsampled geometry. The initial validator error was a zero tangent vector even though none of the materials uses a normal texture. The checkpoint had no zero-normal or zero-area faces, so the repair omitted tangents at export without changing topology, normals, UVs, materials or textures.

## Corrected-reef browser evidence

Root reviewed the same two fish and reef LOD in all three engines at the only target viewports, 1440×900 and 402×874. Running image crops changed, paused crops were byte-equal, and 45-degree turns changed the fish crop in each engine at both viewports. At laptop point `(624,468)`, picking returned `Reef geometry` with the reef visible and `Clownfish` when hidden in all three engines. At phone point `(250,580)`, the result was `Reef geometry` with the reef visible and `Yellow tang` when hidden in all three. A separate PlayCanvas phone pick at `(180,300)` returned the visible clownfish. These checks show that the study's mesh picking includes the real reef geometry in its nearest-hit result; they do not create service links.

The fish are a clownfish and yellow tang, compared visually with the [Monterey Bay Aquarium clownfish reference](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/clownfish) and [Oregon Coast Aquarium yellow tang reference](https://aquarium.org/animals/yellow-tang/). Root's earlier angle/playback review found recognizable volume and faces, but the current mesh, baked shading and approximate fins remain technical approximations rather than verified anatomical fidelity.

The viewport/emulation measurements below came from one desktop browser host. They are frame intervals sampled over 180 frames and renderer draw-call counts, not GPU render times, controlled device benchmarks, or physical-phone results.

| Engine | 1440×900 draw calls | Median / p95 interval | 402×874 emulated draw calls | Median / p95 interval |
| --- | ---: | ---: | ---: | ---: |
| Three.js | 29 | 16.7 / 27.5 ms | 29 | 16.7 / 22.1 ms |
| Babylon.js | 25 | 16.9 / 24.9 ms | 25 | 16.6 / 21.5 ms |
| PlayCanvas | 25 | 18.2 / 26.8 ms | 25 | 17.0 / 25.8 ms |

The captured fish motion, picking behavior and measurements do not reveal a photorealism or performance winner. Phone composition in this study hides most of the yellow tang behind the reef footprint; this is a limitation of the fixed proof composition, not a full-product layout test. Root's review captures remain temporary local files at `/tmp/aq-root-reef-{three,babylon,playcanvas}-{laptop,phone}.png`.

The normalized gray direct-light comparison was measured at 1440×900; it is fixture-specific, not a universal engine conversion or fidelity ranking. The fixture uses the source PBR materials and direct lights but has no caustics, volumetric scattering or water-clarity model. The reef scan retains baked underwater shading, open/cut edges and underside, and a flat substrate footprint. Root accepted the asset for technical engine comparison only.

## Capability summary and recommendations

The shared fixture isolates engine loading and interaction APIs from asset and rig quality. Three.js uses `GLTFLoader`, `AnimationMixer`, a `Raycaster`, and `WebGLRenderer`; Babylon.js uses `ImportMeshAsync`, `AnimationGroup`, `scene.pick`, and `SceneInstrumentation`; PlayCanvas uses container asset loading, an animation component, asynchronous `Picker`, and application draw-call counters. All three load the same two fish files, embedded clips and reef file. The gray direct-light fixture was normalized separately; none of these code paths establishes a general lighting equivalence or a fidelity ranking.

The standalone study's picker reports only the nearest tagged visible mesh (fish, reef or the gray control). It does not create service links or keyboard-accessible fish targets. Its placement is fixed by viewport and its 45-degree control rotates the fish; the three comparison paths do not consume AQ-34 routes, detect reef obstacles for motion, or resolve AQ-35 habitat anchors. The main-scene adapter described above supplies that separate route integration.

Related work remains deliberately separate from this engine proof. AQ-37's Mesh2Motion binding/export trial used a stylized CC0 clownfish and showed loader/clip compatibility, but distorted deformation and no second realistic species; it does not validate these licensed rigs. AQ-34's tested engine-independent 3D route planner, AQ-35 profiles and AQ-44 timers/events are consumed by the main-scene adapter, while the comparison fixture remains independent. AQ-36's aquarium reference informs observed motion only; it is not an asset or animation transfer.

The fixture's lifecycle evidence is limited to its standalone page: it reads the DOM at module load and tears down on `pagehide`, rather than using a route component. Babylon's scene/engine disposal and PlayCanvas's app destruction are wired to that page exit. The main Three.js route instead uses React effect ownership, browser-only creation, unmount cleanup and late-load disposal as described above; fixture results alone do not verify that implementation.

**AQ-5 recommendation:** use Three.js for the first renderer-integration slice. The controlled evidence shows the same assets, clips, pause/turn behavior and real-reef occlusion picking work across all three engines, with similar desktop-host frame intervals. It therefore does not support a rendering-fidelity or performance victory. Three.js is the most direct fit for the existing React/Vite/TanStack Start TypeScript app: the study already uses `GLTFLoader`, `AnimationMixer`, `Raycaster` and one renderer loop without an engine-specific application wrapper, so one scene can be owned by a mounted React effect. The main implementation now supplies that lifecycle ownership and demonstrates pipeline capacity for rigged body/fin/tail motion, profile-driven travel/turns, reef depth/lighting and native service links. Root accepted that main-integration evidence for AQ-5 AC #3 separately from the fixture and finalized the investigation; final motion/art fidelity and the full roster remain separate implementation work.

**AQ-38 recommendation:** keep Babylon.js as a compatible candidate, but reject a Babylon-only production migration on this evidence. Its `ImportMeshAsync`, animation groups, scene picking, instrumentation, and scene/engine disposal all worked in the controlled study; the tests found no visible or interval advantage that outweighs the simpler Three.js project fit. PlayCanvas also passed compatibility checks, with its own container asset, animation component, and asynchronous picker APIs. Main Three.js lifecycle, route and link integration is now implemented as a technical baseline; underwater optics and final interaction/accessibility validation remain follow-up work.

For AQ-38 AC #3, the combined research evaluates Babylon's actual two-species skeletal body/fin/caudal clips and GLB loading, AQ-37's Mesh2Motion export/load trial, and the selected main renderer's integration with AQ-35/AQ-44 without conflating paths with deformation. The Mesh2Motion trial was an unfitted stylized clownfish loaded in Three.js; it did not establish realistic tang transfer, all-species rig quality or a Babylon production behavior adapter. Those explicit limits informed the direct Blender-rig/Three.js choice rather than an assertion that every candidate workflow succeeded. Root accepted this bounded evaluation and finalized AQ-38; the remaining implementation and fidelity tasks stay open.

The fish meshes and motion remain technical baselines with baked shading, approximate fins and no independently articulated eyes, gills or mouth. The study does not establish production-quality anatomy, equivalent reef lighting, underwater optics, full-school performance, habitat-aware navigation, service-link accessibility, or renderer lifecycle integration with the application. Translating a still image alone remains insufficient for the product's realistic-fish goal.

Detailed earlier asset comparisons, local rig and Mesh2Motion experiments, calibration notes, and historical limitations are preserved in [rendering-research-history.md](rendering-research-history.md); they are not current entrypoints or claims that those historical prototypes ship.

## WebGPU and the WebGL fallback (AQ-149)

**Use WebGPU for new visual enhancements and appearance reviews.** All of the user’s devices support WebGPU. Keep WebGL operational for compatibility and recovery. Preserve its existing appearance unless the user asks for a WebGL change.

The aquarium uses native WebGPU when the browser exposes an adapter. `AquariumScene` imports the backend on demand, awaits initialization and checks which backend Three.js actually selected. The existing WebGL renderer handles unavailable or denied adapters, loss of the native device and renderer errors. A fresh canvas is required when switching context types. The component keeps service configuration and pause state. The simulation and camera restart. The development look-dev and alternate reef studies continue to use WebGL.

Open `/?reefQuality=max` to try native rendering in a secure context such as localhost. Use `/?reefQuality=max&renderer=webgl` to compare WebGL on the same build. The aquarium canvas has a `data-renderer` attribute showing the selected backend. See the [comparison and browser checks](asset-evidence/reef-webgpu-20261213/README.md), the [original WebGPU evaluation](research/webgpu-evaluation-aq77.md) and the [Three.js migration guide](https://threejs.org/manual/pages/webgpurenderer.html).

The two backends read the same GLBs, rig transforms, simulation time and material inputs. `surface-inputs.ts` associates live values with the original materials without serializing textures into their user data. The WebGPU library uses Three.js node materials and WGSL for the fish flex, coral sway, pigmentation, water and light response. The visibility volume uses RGBA8 on WebGPU. Instanced quads preserve the size and texture of motes and bubbles. A cube capture of the reef supplies both the water and the side panes. WebGL uses its separate wall reflectors.

On WebGPU, `webgpu-lighting.ts` draws the scene once into the same linear half-float target at every tier. On High, the depth attachment bounds a lower-resolution shaft raymarch. At 2× Max, the final pass also filters edges in linear light. Balanced and Low use a shaft plane and only apply tone mapping and color conversion to the finished scene. The adaptive Standard renderer prepares these cheaper passes during the hidden loading frames. The WebGL path retains the [AQ-146–148 optimizations](asset-evidence/reef-webgl-20261213/README.md) with a post-tone-map filter. Different material and blending calculations affect highlights, fine edges and coral color. Lower quality tiers can use the shaft plane on both backends.

## Runtime LOD, lazy loading, and adaptive quality (AQ-76)

Measured on `gemini_control` at the AQ-76 implementation (base tip `85e7623`, PR #15 merged), from the checked-in files — not a browser session.

**Blocking fish bytes, before vs. after.** Before, `initialize()` blocked first paint on a single `Promise.all` loading all 15 fish GLBs regardless of configuration: 18,537,700 B total (proof clown 5,973,300 B + proof tang 1,316,848 B + 13 splat-fish 11,247,552 B). After, Phase 0 blocks on rocks, corals, and the first 3 configured species only. With the default 5-service configuration (yellow-tang, banggai-cardinalfish, royal-gramma, ocellaris-clownfish, blue-tang, in service order), Phase 0 fish bytes are 2,786,052 B (tang 1,316,848 + banggai 647,476 + royal-gramma 821,728) — an 85% reduction in blocking fish bytes vs. loading all 15, and 73% vs. loading all 5 configured species (10,446,212 B). The remaining 2 configured species load in the background after `ready`; the 10 unconfigured species (8,091,488 B) never load. A single GLB failure now degrades that species to its thumbnail sprite instead of failing the whole scene.

**Distance LOD.** The single band is calibrated to the real camera geometry (camera z = 9, fish z in −4.6…2.8, depth 6.2–13.6): LOD0 full GLB below ~8.5 m, LOD1 full GLB at half clip rate beyond ~8.5 m, with ±0.75 m hysteresis and a projected-screen-size override (≥140 px stays LOD0). There is no sprite tier any more: the LOD2 thumbnail-sprite swap (far fish replaced by a flat 2D sprite above ~11 m) was removed 2026-11-09 at Ryan's direction — it read as a visible snap from a lifelike 3D fish to a flat model. Fish keep their full GLB at every depth; LOD is animation-rate only, so the scene renders ~133k triangles regardless of fish distance. The thumbnail sprite survives only as the no-GLB fallback before a lazy load lands. No decimated `*_lod1.glb` assets are generated: decimating skinned GLBs risks breaking the skeleton/clip/turning-rig binding, and LOD1 is animation-rate only by design.

**Adaptive quality (AQ-76, AQ-153).** Standard starts on High with a pixel ratio cap of 1.5. Balanced and Low cap it at 1.0. Low also tightens fish animation LOD bands by 15%. WebGPU keeps the key light casting shadows throughout. High and Balanced refresh the map every third rendered frame. Low refreshes it every sixth frame and reuses the current map in between. Forced draws such as Pause and layout changes still refresh immediately. Toggling the light's `castShadow` flag would rebuild lit pipelines across the scene. Only the WebGL fallback disables shadows on Low.

The controller steps down after two slow windows (EMA above 19 ms or p95 above 22 ms) with a five-second cooldown and probes recovery after three fast windows (EMA below 17.5 ms and p95 at most 22 ms). Step-ups stay sticky behind a 30-second hold after any tier change, backing off to 60 s and then 120 s when a stepped-up tier drops back down within 30 s and resetting to 30 s once held stably past 30 s. Windows cover 120 samples or at least 30 samples spanning two seconds. Hidden, paused and reduced-motion frames are excluded without clearing sticky holds or backoff. See the [frame-time budgets](photorealism-budgets.md#3-frame-time-budgets-both-viewports) for the separate 16.7 ms target.

**Not yet measured.** Browser frame intervals (median/p95) and `renderer.info.render` triangle counts before/after at 1440×900 and 402×874, time-to-first-fish, and screenshot pairs for LOD transitions and sprite→GLB swaps still need a live browser run and Root visual review; the unit tests cover the controller thresholds, hysteresis, queue ordering, and failure isolation, not live frame rates.

## Asset delivery budgets (AQ-70.3)

The scene budgets allow 3.5 MiB of first-paint fish GLBs, 24 MiB of fish GLBs in total, 40 MiB of scene GLBs and 512 MiB of estimated GPU texture memory. Frame targets are 16.7 ms median and 22 ms sustained p95. The manifest tests enforce per-class limits and the documented KTX2 delivery rules for the assets they cover. The December 3 laptop capture measured 51.17 MiB of GLBs for the default scene. The budget specification records the measured requests, timing, coverage gaps and historical phone baseline. [Photorealism budgets and measurements](photorealism-budgets.md)

## Modular coral variation, optics, volumetric god rays, spline navigation, vertical depth zonation, and fish focus dolly (AQ-95, AQ-96, AQ-97, AQ-98, AQ-99, AQ-100)

- **Modular Coral Variation Library & Instanced Scatter (`AQ-95`)**: `src/rendering/scene/reef-assembly.ts` defines `MODULAR_CORAL_VARIATION_LIBRARY` (4 branching SPS, 3 plating montipora, 3 fleshy LPS, 2 colonial polyps/zoanthids, 2 brain corals, and 2 encrusting rock patches), `ACTINIC_RIM_TINT_HEX` (cyan, magenta, neon-green), and `buildInstancedCoralScatters` (`THREE.InstancedMesh` scatter batching with per-instance transforms and deterministic tint palettes).
- **High-Kelvin Reef Spectrum, Upward-Normal Caustics & Marine Snow (`AQ-96`)**: `src/rendering/scene/underwater-optics.ts` defines `REEF_SPECTRUM_KELVIN_RANGE` (`14000..20000`), `createReefFogExp2` (`THREE.FogExp2`), and `createMarineSnowPointsSystem` (`300–500` particle `THREE.Points` marine snow system with synchronous freeze on pause/reduced-motion/hidden), alongside upward-normal (`max(0.0, dot(worldNormal, vec3(0, 1, 0)))`) caustics projection in `src/rendering/scene/caustics.ts`.
- **Volumetric God Ray Cones & Pinnacle Camera Framing (`AQ-98`)**: `src/rendering/scene/light-shafts.ts` provides `createVolumetricGodRayCones` (4–5 angled `THREE.CylinderGeometry` cone meshes with `THREE.AdditiveBlending`, `depthWrite: false`, scrolling noise, and `evaluateGodRayEdgeFade` view-dot-normal soft edge fade) and `VERIFIED_PINNACLE_CAMERA_FRAMING` (`46°` vertical FOV in the `45°–50°` range with slight upward tilt and zero foreground fish clipping).
- **CatmullRomCurve3 Spline Navigation & 3D-Tracked Glassmorphic Service Pills (`AQ-97`)**: `src/rendering/scene/motion.ts` provides `generateCatmullRomSwimCurve`, `smoothWaterRouteWithCatmullRom`, and `evaluateSwimSpeedSynchronizedFlexRate`, while `src/styles/aquarium.css` and `src/components/AquariumScene.tsx` render `.fish-name` as `backdrop-filter: blur(8px)` glassmorphic pills with `.fish-status-dot` indicators anchored via `vector.project(camera)`.
- **Tiered Vertical Swimming Depth Zones (`AQ-99`)**: `src/rendering/scene/fish-spawn.ts` defines `TIERED_VERTICAL_DEPTH_ZONES`, `classifySpeciesVerticalTier`, and `evaluateTieredVerticalDepthRange` grouping species into `surface` schoolers (`blue-green-chromis`, `lyretail-anthias`), `mid-water` cruisers (`blue-tang`, `yellow-tang`, `desjardins-sailfin-tang`, `copperband-butterflyfish`, `flame-angelfish`, `mccoskers-flasher-wrasse`, `six-line-wrasse`, `banggai-cardinalfish`, `ocellaris-clownfish`), and `benthic` perchers (`tailspot-blenny`, `yellow-watchman-goby`, `mandarin-dragonet`, `firefish`, `royal-gramma`).
- **Click-to-Focus Camera Dolly & Fish Inspect Card (`AQ-100`)**: `src/rendering/scene/camera-zoom.ts` (`zoomStateForFishPosition`, `trackFocusedFishCameraState`), `src/rendering/scene/aquarium.ts` (`focusServiceFish`, `getFocusedServiceId`), and `src/components/AquariumScene.tsx` (`.fish-inspect-card`) smoothly dolly and track a selected service fish (snapping immediately under `prefers-reduced-motion` or pause) and reset to the full-tank panorama via the Reset view button, `Escape`, or open-water click.


## Deterministic inspection captures (AQ-70.2)

The development build accepts `?lookdev=1&seed=2026&time=1.25&labels=off`. Start it from the repository with an exact source revision:

```sh
VITE_GIT_COMMIT="$(git rev-parse HEAD)" npm run dev -- --host 127.0.0.1 --port 5214 --strictPort
```

The main-world `window.__AQUARIUM_LOOKDEV__` bridge exists only for a valid development opt-in. `ready()` waits for saved configuration, current navigation generation, all current asset loads and a frozen render. The complete roster is staged deterministically after those inputs settle. Normal aquarium reconciliation continues preserving existing fish state.

The bridge provides `state()`, `renderFrozen()`, `setPreset(name)`, `setSubject(serviceId)`, and `setTime(seconds)`. Presets are `full-scene`, `fish-macro`, `coral-macro`, and `rock-sand-contact`. Select a configured service ID for the fish macro. Reef macros use the central island in portrait and the left island in landscape. Changing preset, subject, time, configuration or layout resets timing windows.

Root captures through CUA CDP at 1440×900 or 402×874 CSS pixels, DPR1. After `ready()`, allow45 animation-frame callbacks for settled DOM/timing samples, call `renderFrozen()`, and capture via `Page.captureScreenshot` with `format: 'png'`, `fromSurface: true`, `captureBeyondViewport: false`, and no clip. Save the returned snapshot as the image's JSON sidecar; verify PNG signature, IHDR dimensions, source revision and asset readiness.

Statistics distinguish RAF presentation intervals, complete CPU render calls, and explicit frozen-render CPU calls. They are not GPU timers. Renderer counts aggregate depth, shadow, main and shaft passes rather than counting unique geometry. Resource Timing reports encoded response bytes and transfer bytes separately; cached bodies, restricted timing and zero sizes must not be mistaken for complete network-download or GPU-memory measurements.

Capture sidecars also include copied `inhabitants` positions and allowed world-height ranges. The [AQ-87 distribution review](asset-evidence/aq87/distribution-20261112/review.json) uses them to verify staged ecological bands and depth spread; these point snapshots do not certify animated-body clearance.

The [committed before baseline](asset-evidence/aq70-2/baseline-before/review.json) records source0e958a0, four presets at both required viewports and two full-reload runs per view. All eight pairs are byte-identical with zero tolerance. Each of16 PNGs has a sidecar. This fixed High inspection mode disables adaptive quality, so its frame timings do not certify normal-runtime budgets. The baseline also does not accept final fish, coral, rock or composition art.

## Overhead reef lighting (AQ-70.6.1 and AQ-70.6.2)

The native renderer supplies a lighting configuration from `webgpu-fixture.ts` after initialization. The shared scene uses that configuration for exposure, direct and indirect light, sand caustics and haze. The WebGL path keeps the original defaults. Each of the three LED modules has a footprint that widens with depth. Surface orientation determines the balance of cool highlights and shadow. Fish retain extra fill. The depth-limited shaft pass uses the same module positions and stops at opaque geometry.

`webgpu-led-reflection.ts` generates a single filtered texture for all three panels. The water shader projects it through the moving wave normals and combines it with the captured reef. A folded horizontal coordinate keeps texture derivatives continuous in magnitude at the panel boundaries. The native renderer owns the texture and releases it on disposal. See the [before and after captures](asset-evidence/reef-led-20261213/README.md) for the reference comparison and device-loss check.
