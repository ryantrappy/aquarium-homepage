---
id: AQ-241
title: >-
  Fix new non-coral WebGPU photorealism and staging findings from round-4 blind
  audit
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 14:41'
updated_date: '2027-01-02 14:49'
labels:
  - webgpu
  - photorealism
  - visual-review
dependencies: []
references:
  - docs/more-realistic-reef-guide.png
documentation:
  - docs/photorealism-reference.md
priority: high
type: enhancement
ordinal: 91000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A round-4 blind photorealism audit (`photo_authenticator`) on the latest `origin/main` (`429dd895`, after PRs #223, #224, and #225) surfaced four genuinely new non-coral issues not tracked in `AQ-239`, `AQ-240`, or other open tasks (all duplicate items remain tracked in `AQ-239` / `AQ-240`):
1. Ocellaris clownfish initial staging: `aquarium.ts` spawned `ocellaris-clownfish` inside the high mid-water vertical band (`y >= +0.07`, far back in Z) directly beneath the foreground Blue Tang rather than near its mounted rose `hostAnemone` anchor (`y ~ -1.55`), making it read as a miniature staged fish in open mid-water.
2. Royal gramma flat self-luminous shading & missing contact shadow on nearby corals: excessive shadow self-emission in `webgpu-species-polish.ts` kept the gramma glowing flatly over shadowed red coral, while close-range analytical fish shadows in `webgpu-surfaces.ts` did not attenuate coral bounce emission strongly enough for a fish hovering millimeters in front of coral folds.
3. Giant clam (`Tridacna`) hollow pitch-black interior trough and crushed lower outer shell: `visibility` occlusion and dark interior shading crushed the clam gape into a hollow black pit lacking visible inhalant/exhalant siphon anatomy and crushed its lower fluted calcium-carbonate shell valves against the sand.
4. Front-glass sand cross-section (`sandEdge`) untouched by live animated caustics and lacking realistic subsurface glass-edge stratification: the bottom tan strip showed a static gradient without live caustic dappling across its top lip or compacted lower sediment/detritus banding against the front glass.

Keep WebGL fallback compatibility working and visually unchanged, and leave coral-specific shaders/assets untouched.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When a mounted `hostAnemone` anchor is available in the reef habitat, `ocellaris-clownfish` spawns directly near its host anemone crown (subject to collision safety) instead of high open mid-water beneath the Blue Tang
- [x] #2 Royal gramma reduces flat shadow self-emission to match local reef shading, and close-range analytical WebGPU fish shadows visibly darken nearby coral/rock folds behind/beneath hovering fish (attenuating both albedo and local bounce emission)
- [x] #3 The WebGPU `Tridacna` giant clam displays distinct anatomical inhalant (fringed slit) and exhalant (tubular cone) siphon detail inside a translucent gill cavity rather than a hollow pitch-black trough, and its lower fluted calcium-carbonate outer shell valves resist bottom-of-grid visibility crushing so they read clearly above sunlit aragonite sand
- [x] #4 The WebGPU front `sandEdge` cross-section displays live animated caustic dappling along its sunlit top lip matching the foreground sandbed above it, layered over realistic compacted subsurface aragonite strata and organic detritus grain pockets pressed against the front glass
- [x] #5 WebGL fallback remains working and visually unchanged; `npm run typecheck`, Vitest (including new regression tests), `node scripts/check-reef-asset-manifests.mjs`, `npm run build`, `backlog doctor`, and live Chrome WebGPU Max verification at 1440x900 and 402x874 (Zen mode HUD/equipment hidden, Pause/Resume, 0 console errors) pass cleanly
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Clownfish host-anemone spawning (aquarium.ts + test): when spawning ocellaris-clownfish in a reef habitat with a hostAnemone anchor (and no conflicting territory override), prefer spawning right beside/above the rose host anemone using the species capsule query and unconstrained vertical band, with safe fallback to standard spawn.
2. Royal gramma shading & close-range fish-to-coral contact shadows (webgpu-species-polish.ts, webgpu-surfaces.ts): dial back royal-gramma shadow self-emission; strengthen close-range front/overhead analytical fish shadow and gently attenuate coral/rock bounce emission behind hovering fish.
3. Tridacna clam siphon anatomy, sunlit lower fluted shell & floor-rubble visibility protection (webgpu-clam.ts, webgpu-surfaces.ts): render anatomically distinct inhalant fringed branchial slit and exhalant tubular cone siphon inside a shaded marine gill trough instead of pitch-black emptiness; protect clam valves and low sand-floor rubble from bottom-of-grid 3D visibility crushing and add sunlit aragonite floor bounce to lower fluted clam shell scutes.
4. Live animated caustic lip & subsurface glass stratification on sandEdge (webgpu-surfaces.ts): animate cool-cream caustic ripples along the top sunlit lip of sandEdge using live photoperiod time and deepen lower subsurface compacted sediment/detritus banding while preserving the rgb('#726c62') contract.
5. Verify typecheck, Vitest (including new regression tests), manifest checks, production build, backlog doctor, and live Chrome checks at 1440x900 & 402x874 WebGPU Max + 1440x900 WebGL fallback.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented all 4 genuinely new non-coral findings from the round-4 blind photorealism audit on origin/main 429dd895 (branch feat/aq241-round4-noncoral-fixes; leaving AQ-241 In Progress for Root final review; WebGL fallback unchanged; coral shaders/assets untouched).

Changes:
- Clownfish host-anemone staging (fish-spawn.ts, aquarium.ts, fish-spawn.test.ts): exported resolveHostAnemoneSpawnPreference so ocellaris-clownfish prefers spawning directly beside its mounted rose hostAnemone anchor (clamped to its ecological band and validated with the species permeable anemone capsule query, with safe fallback), eliminating high mid-water staging beneath the Blue Tang.
- Royal gramma shading & close-range coral contact shadow (webgpu-species-polish.ts, webgpu-surfaces.ts, webgpu-surfaces.test.ts): reduced royal-gramma shadow self-emission (warmSss, magentaGlow, scaleGlint) so it matches shaded crevices; strengthened close-range front/overhead analytical fish shadows and attenuated bounce emission behind hovering fish.
- Tridacna clam siphon anatomy, pale fluted lower shell & low floor-rubble visibility protection (webgpu-clam.ts, webgpu-surfaces.ts): added distinct anatomical inhalant (fringed branchial slit) and exhalant (tubular cone) siphon detail inside a translucent gill cavity; protected clam valves/cavity and low sand-floor rubble from bottom-of-grid 3D visibility crushing; added warm aragonite floor diffuse bounce to the lower fluted calcareous shell valves.
- Front sandEdge live animated caustics & subsurface glass stratification (webgpu-surfaces.ts): animated dual-scale refracted caustic bands along the sunlit top lip of sandEdge using live photoperiod time layered over compacted lower subsurface aragonite strata and organic detritus grain pockets (preserving rgb('#726c62') contract).

Verification:
- npm run typecheck (tsc --noEmit + 22 scripts): PASS
- Targeted Vitest run (9 affected suites, --maxWorkers=2, including new AQ-241 regression tests in fish-spawn.test.ts & webgpu-surfaces.test.ts): 9/9 files, 167/167 tests PASS
- node scripts/check-reef-asset-manifests.mjs: PASS (32 files verified)
- npm run build: PASS
- backlog doctor: PASS
- Live Chrome verification on freshly built server (http://127.0.0.1:5253/):
  - 1440x900 WebGPU Max (?reefQuality=max): 2880x1800, 0 console errors, Pause/Resume verified, Zen mode hides HUD & 3D wall heater cleanly; post-fix clean PNG confirmed Ocellaris clownfish nestled right inside its pink rose host anemone, natural royal gramma shading, pale fluted calcium-carbonate clam lower shell & textured cavity, live granular caustic-lit front sand edge, and lifted foreground rubble.
  - 402x874 WebGPU Max (?reefQuality=max): 1748x804, 0 console errors, clean rotated portrait layout.
  - 1440x900 WebGL fallback (?renderer=webgl): 1440x900, 0 console errors, unchanged appearance.
<!-- SECTION:NOTES:END -->
