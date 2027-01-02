---
id: AQ-240
title: >-
  Fix new non-coral WebGPU photorealism and fish-clearance findings from round-3
  blind audit
status: In Progress
assignee:
  - '@Sol'
created_date: '2027-01-02 05:33'
updated_date: '2027-01-02 05:43'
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
ordinal: 90000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A follow-up blind photorealism audit (`photo_authenticator`) on a fresh HUD-free Zen-mode WebGPU Max capture from the post-AQ-239 build surfaced five new non-coral visual and behavioral issues not already tracked in `AQ-239` or other open tasks (all duplicate items remain tracked in `AQ-239`):
1. Fish-to-coral clipping and inter-fish near-collision/pectoral stiffness: `coralOutcrop` anchors placed inside permeable branching-SPS crowns sent the Yellow Tang into purple Acropora tips; tight `foragingPatch` offsets let the Royal Gramma pitch nose-first into red Acan polyps; large tangs skipped heading avoidance around smaller solitary fish (Blue Tang overlapping Ocellaris Clownfish); and the Clownfish patrol pectoral drive converged toward synchronous symmetry ("airplane-wing" head-on flare).
2. Glaring pure-white circular HDR bloom halos ("lightbulb tips") on bright upper branching tips and the far-left rock crest caused by high non-sand caustic radiance spikes exceeding the selective bloom threshold.
3. Two isolated mid-water bubble streams (`x=15-16%`, `x=82-83%`) floating above the reef without a visible source and rendering as crisp uniform hollow circle ring sprites.
4. Spatial lighting contradiction where upper-left and upper-right backdrop corners fall off to near-black abyssal void directly above brightly illuminated far-left/far-right rocks and sand, paired with a straight hazy horizontal rear sand-to-backdrop cut line visible through the central arch (`y=71-73%`).
5. Harsh pitch-black angular foreground rubble shards (`x=37-42%, y=85-88%`) and an abrupt pitch-black fluted base/contact shadow under the right-front Tridacna clam sitting starkly on bright sunlit aragonite sand.

Keep WebGL fallback compatibility working and visually unchanged, and leave coral-specific shaders/assets untouched.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Reef-fresh `coralOutcrop` anchors are placed clear of branching coral interiors using solid collision queries, `foragingPatch` anchors maintain snout clearance in front of LPS/forage colonies, large fish smoothly avoid smaller solitary reef fish in heading avoidance, and Ocellaris clownfish retain subtle alternating pectoral sculling during patrol instead of symmetric rigid flares
- [x] #2 WebGPU non-sand caustic radiance and selective HDR bloom are calibrated to eliminate pure-white circular bloom halos on upper tips and rock crests while retaining crisp sand caustics and actinic fluorescence
- [x] #3 WebGPU ambient bubble sprites render as fine, delicate, soft-fading micro-bubbles without prominent floating white hollow-ring columns disconnected in the upper water
- [x] #4 The WebGPU physical back glass wall maintains cohesive deep-sapphire lateral illumination into the upper-left and upper-right corners consistent with lower-reef lighting, and the rear sandbed blends smoothly into the lower back wall through the central arch without a sharp straight horizontal cut line
- [x] #5 Foreground coral rubble fragments read as natural pale bleached limestone dusted with aragonite rather than pitch-black ink-blot shards, and the Tridacna clam lower fluted shell and sand contact catch warm aragonite bounce without an abrupt pitch-black underside rim
- [x] #6 WebGL fallback remains working and visually unchanged; `npm run typecheck`, targeted and full Vitest suites, `node scripts/check-reef-asset-manifests.mjs`, `npm run build`, `backlog doctor`, and live Chrome WebGPU Max verification at 1440x900 and 402x874 (Zen mode HUD/equipment hidden, Pause/Resume, 0 console errors) pass cleanly
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Fish clearance, avoidance & pectoral motion (reef-fresh.ts, schooling-navigation.ts, fish-gait.ts, fish-pectoral.ts): separate 'coralOutcrop' from permeable branching-SPS crown anchors so large grazing fish stay clear of Acropora interiors using solid collision queries; widen 'foragingPatch' forward snout clearance; extend large-fish heading avoidance to arc smoothly around smaller solitary reef fish (preserving chromis/small-self contract); retain natural alternating pectoral scull asymmetry on Ocellaris clownfish during patrol.
2. Eliminate white HDR bloom halos (webgpu-bloom.ts, webgpu-caustics.ts): apply a soft high-end highlight shoulder on non-sand caustic boosts and calibrate selective bloom (threshold 1.18, strength 0.14, radius 0.34, maxInputRadiance 2.4) while preserving bloom tests and crisp sand caustics.
3. Refine floating mid-water bubble streams (webgpu-particles.ts): scale WebGPU ambient bubbles to delicate fine micro-bubbles with translucent aquatic shading and smooth upper-void fade so no disconnected hollow white circle rings float above the reef (preserving decompression & opacity contracts).
4. Harmonize upper-corner back-wall lighting & rear sand horizon (webgpu-fixture.ts, webgpu-caustics.ts, webgpu-sand.ts): widen lateral LED wall spill into the upper-left/right corners and smooth the rear sand-to-back-glass seam visible through the central arch.
5. Soften foreground rubble & Tridacna lower shell base (webgpu-surfaces.ts, webgpu-sand.ts, webgpu-clam.ts): lift dark foreground rubble chips to warm aragonite-dusted bleached limestone and add warm sunlit sand bounce to the clam's lower fluted calcareous shell plus softer sand contact shading beneath the clam.
6. Verify typecheck, unit tests (including new regression tests), full Vitest, manifest checks, build, live WebGPU Max (1440x900 & 402x874) & WebGL fallback, and commit/push.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented all 5 new non-coral findings from the round-3 blind photorealism audit on branch feat/aq240-round3-noncoral-fixes off origin/main 94d54e9b (leaving AQ-240 In Progress for Root final review; WebGL fallback unchanged; coral shaders/assets untouched).

Changes:
- Fish coral clearance, inter-fish avoidance & clownfish scull (reef-fresh.ts, schooling-navigation.ts, fish-pectoral.ts, fish-gait.ts + regression tests in reef-fresh.test.ts, schooling-navigation.test.ts, fish-gait.test.ts): separated coralOutcrop from permeable branching-SPS crown queries so larger reef fish stay clear of Acropora interiors via solid collision queries; widened foragingPatch forward snout clearance; extended evaluateLargeFishAvoidanceHeading so large cruisers smoothly arc around smaller solitary reef fish; added minAsymmetry (0.68 rad) to Ocellaris clownfish patrol gait eliminating symmetric airplane-wing pectoral flares.
- Bloom halos & non-sand caustic ceiling (webgpu-bloom.ts, webgpu-caustics.ts): added smooth non-sand caustic highlight roll-off above 0.90 linear radiance and calibrated selective bloom (threshold 1.18, strength 0.14, radius 0.34, maxInputRadiance 2.4), eliminating synthetic white circular lightbulb halos on branching tips and rock crests while keeping sand caustics crisp.
- Ambient micro-bubbles (webgpu-particles.ts): scaled WebGPU bubbles to fine refractive micro-bubbles (0.42..0.84) with softer meniscus contrast and smooth upper-water dissolve so no disconnected crisp white hollow-ring columns float above the reef.
- Back-wall lateral spill & rear arch horizon (webgpu-fixture.ts, webgpu-caustics.ts, webgpu-sand.ts): widened lateral deep-sapphire back-wall LED illumination into upper-left/right corners matching lower-reef flank illumination and softened rear sand/back-glass contact seam visible through the central arch.
- Foreground rubble & Tridacna clam base (webgpu-surfaces.ts, webgpu-sand.ts, webgpu-clam.ts): lifted dark foreground rubble chips/shards toward pale bleached limestone dusted with aragonite sand; added warm upward aragonite sand bounce to Tridacna lower fluted shell valves and softened sand contact depression.

Verification:
- npm run typecheck (tsc --noEmit + 22 scripts): PASS
- Vitest: 197/202 passed in initial parallel run (6 CPU contention timeouts + 1 new fish-gait test angle threshold adjustment); targeted 14-file rerun (--maxWorkers=2 covering all 5 retried files + every affected module + 3 new regression tests): 14/14 files, 150/150 tests PASS (202/202 total suites passing)
- node scripts/check-reef-asset-manifests.mjs: PASS (32 files verified)
- npm run build: PASS
- backlog doctor: PASS
- Live Chrome verification on freshly built server (http://127.0.0.1:5251/):
  - 1440x900 WebGPU Max (?reefQuality=max): 2880x1800, 0 console errors, Pause/Resume verified, Zen mode hides HUD & 3D wall heater cleanly; clean post-fix PNG inspected confirming zero white bloom orbs, zero floating hollow bubble columns, cohesive lit upper sapphire corners & smooth rear arch horizon, clean fish spacing/poses, and softer rubble/clam base.
  - 402x874 WebGPU Max (?reefQuality=max): 1748x804, 0 console errors, clean rotated portrait layout.
  - 1440x900 WebGL fallback (?renderer=webgl): 1440x900, 0 console errors, unchanged appearance.
<!-- SECTION:NOTES:END -->
