---
id: AQ-152
title: Redo Flagtail grouper 3D model for photorealism
status: Done
assignee:
  - '@root'
created_date: '2026-12-19 20:24'
updated_date: '2026-12-20 14:22'
labels:
  - modeling
  - enhancement
dependencies: []
type: enhancement
ordinal: 206000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The AQ-151 Flagtail grouper model (Cephalopholis urodeta) used fully procedural geometry and textures, producing an unrealistic cartoon silhouette, mouth slit, and reversed caudal stripes. Rebuild the model and thumbnail from a photorealistic project-original studio profile reference with accurate Cephalopholis urodeta anatomy, posteriorly converging white caudal bands, sculpted 3D eyes/opercula, clean flush-closed articulated jaw with internal oral cavity for predation strikes, translucent 3D pectoral fins, and realistic wet PBR maps.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Project-original photorealistic Flagtail grouper studio profile artwork and 600px alpha-preserving WebP thumbnail replace the cartoon thumbnail with accurate Cephalopholis urodeta anatomy and posteriorly converging white caudal stripes
- [x] #2 Packed uncompressed Blender source, identical runtime and override GLBs (<= 1.5 MB, single shared-buffer 2-primitive mesh, 11-bone rig, rotation-only swim clip), inspection JSON, and strike clip JSON are rebuilt and pass all contract/envelope/scale/manifest checks
- [x] #3 Closed-mouth rest pose renders seamlessly with photographic scales and glossy 3D eyes, while the premade predation strike animation cleanly opens the jaw and flares the opercula into an internal dark oral cavity with zero gaps or tearing
- [x] #4 All unit tests, typecheck, manifest checks, runtime clip check, production build, and live 1440x900 WebGPU browser review pass, and a PR is opened against main
- [x] #5 Cruising, approach, capture and recovery follow documented real grouper observations. Verify movement on the actual WebGPU model including normal-speed and slow-motion evidence.
- [x] #6 The trailing edge of the caudal fin has a slight continuous outward arc in profile and throughout the swim, with the white bands still meeting at the rear.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Generate photorealistic Cephalopholis urodeta side-profile studio reference via built-in Nano Banana and extract clean alpha cutout + 600px WebP thumbnail. 2. Rewrite build_fish_flagtail_grouper.py to construct a muscular watertight 3D grouper body from the photographic SDF contour with 3D head/eye/operculum sculpting, flush-closed split-seam hinged lower jaw + recessed dark oral cavity + maxillary cheek webs, translucent 3D pectoral fins, flank pectoral inpainting, high-res biological PBR maps, and 11-bone swim + strike clips. 3. Visually inspect profile, 3/4 head, and open-jaw strike Cycles renders in Blender 5.2.3 LTS and iterate until photorealistic. 4. Update fish-scale.ts, fish-art-provenance.json, ASSET_NOTICES.md, flagtail-grouper.test.ts, and WebGPU species polish if needed. 5. Run full automated verification and live 1440x900 WebGPU browser review (cruising + inspect + strike), commit scoped files, finalize task, push, and create PR.

6. Continue the supplied head study and original profile on the existing rig. Validate the mouth through recovery, compare with other swimmers on Max WebGPU, remove the temporary photo loader and include screenshot and in-engine capture in the PR.

7. Keep the verified model as the PR baseline. Review primary research and real grouper footage, address the user’s movement feedback across cruising, stalking, capture and recovery, then push each reviewed change group to that PR with updated evidence.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root took over the local AQ-152 iteration at the user's request. The v8 photo variant is above budget and uses a separate projection. Preserve candidate files locally and use the project-original AQ-152 profile for the shipped maps.

Root review 2026-12-19. The v8 study rendered a second fin on the body, an exposed hinge and broken tail markings. Kept the short underbite and high forehead, built sections and fin UVs from the supplied AQ-152 v6 profile, and kept the original AQ-151 GLB on WebGL. Corrected pectoral palette slots before running node scripts/sync-blender-override.mjs --learn-guide in a clean output tree. The 13 roster GLBs and manifest matched byte for byte. Imported the grouper guide only to preserve unrelated inspection references.

The first Max capture showed suction aimed at the snout and recovery ending on removal of the prey. Re-aimed in local jaw coordinates and retained the swallowed prey snapshot until coast completes. Reopened Blender 5.2.3 LTS source and checked 11 bones, 3 packed maps, 49 swim and 65 strike samples. All 108 sampled mouth seam groups stayed coincident. The jaw tip moved 0.2443 model units on strike and 0.0078 swimming. Review screenshots and slower playback are in docs/asset-evidence/aq152/.

WebGPU production build in Chrome on Apple Metal at 1440 × 900, 2x, Max with five display-only services. Inspected the moving grouper, paused, resumed, opened settings, saw royal-gramma in stomach contents and successfully restocked. The evidence capture separately fixes starting positions, camera and simulation steps for framing the same in-engine strike.

User requests a PR now and a push after each change group. The initial capture is a baseline for movement iteration. All 1,337 initial unit tests passed with a 30 s allowance. The unrelated histogram timeout passed on its default-timeout rerun along with 18 focused checks. Typecheck, production build, manifests, all 22 runtime clips, WebGPU live hunt and restock, and WebGL fallback controls passed.

PR 109 baseline 0762eb3. Root movement review found a slow inherited loop, a second shader-driven tail rhythm, rigid fin roots and a tail that crossed in front of the head on turns. Reviewed C. argus reef footage at 4.6–6.4 s and 16–17.5 s and Au et al. on grouper postures. Reworked the packed swim action and WebGPU gait. Apple Metal at 1440 × 900 Max confirmed the second turn bent in the wrong direction. Reversed the signed spine response independently of steering fins and verified the third pass. Mesh tests measured peak-to-peak tail travel of 1.0%, 12.5% and 17.8% of length in hover, patrol and dart. 169 focused checks, typecheck, 22 runtime clip checks, packed source, 108 seam groups and isolated sync passed. Updated only the grouper guide. Next review the approach, quick ram, prey entry and recovery.

Root movement review, group 3. Replaced the slow stationary gulp and repeated chews with a single ram, cranial lift, hinged jaw, lagging opercula, fin brake and coast. Used Collins ch. 4 timing from E. itajara as a proxy, with capture, peak gape and closure 83/125/250 ms from onset. The moving prey keeps its size. The controller leads it, turns before advancing, can scull back for room and checks glass and reef clearance before launch. Reopened packed Blender source, both actions, 108 seam groups with zero separation and the canonical sync. Verified the real GLTFLoader skin at 60 Hz against the simulated lip intercept, 108 focused tests, typecheck, 16 asset/inspection pairs and 22 runtime clips. Five of five free-swimming WebGPU hunts completed, two after a retry. Reviewed 30 fps hunt.webp and the quarter-speed strike.gif from the same staged encounter on Apple Metal at 1440x900. Final production review pending.

Root review of 012680d. A git archive of the PR passed 1,344 tests in 123 files (three workers, 30 s timeout), typecheck and 22 script syntax checks, production build, all 16 manifest pairs and 22 GLTFLoader runtime checks. Ran this production build in fresh Chrome profiles at 1440×900, 2×, with five example fish and no real service URLs. Apple Metal WebGPU loaded the new mesh and completed a hunt, inspection and Restock. The WebGL pass loaded the retained original. Both passed pause/resume and settings without console errors. Reviewed downloaded files. Re-encoded the two real-time previews with independent frames to remove background blocking during the turn, preserving 204 frames / 6.8 s and 82 frames / 2.733 s. Checking the shape of the snout through the turn before final signoff.

User review on 2026-12-20. The trailing edge looks too straight. Form a shallow continuous arc in the actual caudal rays, hold the center and length, keep the converging white bands, and check it in motion as well as in profile. Root will review and push this group to PR 109.

Root review of the rounded caudal edge. Compared three radii against the prior profile and reviewed both flanks, the turn, and the strike at 1440×900, 2× in Max WebGPU on Apple Metal. Checked all 49 swim and 37 strike poses on reopening the packed Blender source. The center projects 0.03534 model units behind the chord across the middle two thirds of the fin, retaining the white chevron, original body length and 108 closed seams. A new regression test checks curvature throughout the skinned swim. Rebuilt the alpha picker from the same geometry. Both GLBs match at 979,036 bytes. The override sync matched all 13 roster GLBs and their manifest, updating only the grouper measurements in the learned guide. All 1,345 tests in 123 files passed with four workers and a 30 s timeout, plus typecheck, 22 runtime clips, 16 asset pairs, production build and a byte comparison of its emitted GLB. Inspected all five refreshed captures including decoded animation frames.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Rebuilt the flagtail grouper from original art with a shallow rounded tail, a packed 11-joint rig and a matching picker. The WebGPU swim shifts from paired fin sculling to tail-driven bursts, with coordinated turns, a forward strike through moving prey and a braking stroke. Related grouper observations guide the timing. The hunt is opt-in. PR 109 contains the close-up, five-fish comparison, real-time swim and hunt, and a quarter-speed GIF. Root review passed all six criteria. Deployment remains with the user.
<!-- SECTION:FINAL_SUMMARY:END -->
