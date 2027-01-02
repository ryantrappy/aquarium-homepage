---
id: AQ-238
title: Address WebGPU Max photorealism giveaways from blind Zen-mode visual audit
status: Done
assignee:
  - '@root'
created_date: '2027-01-02 02:08'
updated_date: '2027-01-02 03:41'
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
ordinal: 81000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A blind realism evaluation was run on `origin/main` (`fc586b82`) using a HUD-free WebGPU Max Zen-mode capture (`/?reefQuality=max`, 2x DPR, `data-renderer="webgpu"`). An unbiased visual-evaluator subagent given only the neutrally named image identified it as a real-time 3D render with 99% confidence.

Prioritized giveaways reported by the blind audit:

Tier 1 — Immediate giveaways:
1. Sandbed, caustics & lighting occlusion: single-layer procedural Voronoi-like caustic webbing with uniform line width and no chromatic softness; bright caustics bleed into shadowed zones under the rock arch and overhangs; caustics do not visibly wrap onto live rock, plating corals, clam, or swimming fish; sand bed looks flat/blurry with a clean grey horizontal cutaway strip at the bottom edge.
2. Water surface underside, shafts & backdrop: generic procedural ripple normal map lacking distorted total-internal-reflection of the reef below; uniform parallel vertical light curtains across the full water column rather than localized overhead LED fixture shafts; infinite uniform blue gradient void instead of a physically close dark tank back wall.
3. Upper-left `-- °C` hardware prop: matte-grey rounded box behind the purple staghorn reads as a 3D UI/telemetry widget with crisp white `-- °C` vector text, stiff vertical cable, and no water refraction/glare or biofilm.

Tier 2 — Subject-level tells (fish & hero corals):
4. Visible fish (yellow tang, blue regal tang, ocellaris clownfish, royal gramma): matte-wax/vinyl PBR feel, opaque painted fin textures lacking thin translucent fin rays/backlighting, subtly faceted silhouettes, flat eyes lacking bright curved cornea catchlights, royal gramma appearing overly bright inside the shadowed arch, and clownfish sitting rigidly in the anemone without tentacles draping or casting warm contact shadows onto its flanks.
5. Corals, anemone & clam: silicone-like uniform tapered anemone tentacles; polymer-clay-like chunky lower-left euphyllia and stamped radial polyps; doughy red acan folds; painted/floating look on bottom-left chalice; overly smooth electric-blue Tridacna clam mantle; smooth ceramic plating Montipora/Turbinaria with bumped dots; smooth cylindrical SPS branches lacking crisp tubular corallites and fuzzy polyps; repetitive zoanthid buttons and foam-like green right mound.

Tier 3 — Environment integration:
6. Rockwork & coral seams: angular silhouette facets along the arch and flanks, airbrushed magenta coralline patches, hard mesh-intersection seams where corals meet rock without encrusting bases/local AO/color bounce, and flattened vertical light falloff under overhangs.

Tier 4 — Camera optics & staging:
7. Missing camera/water optics: uniform CG sharpness across every depth plane, sterile water column without subtle suspended micro-particulates or overhead-lit specks, no subtle front-glass presence, and mid-tone-heavy dynamic range lacking actinic fluorescence punch.
8. Staged symmetry & frozen motion: clean side-profile fish framing with zero fin-tip motion softness.

Scope note: Target WebGPU Max/WebGPU rendering only; keep the WebGL compatibility fallback unchanged per project policy.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 WebGPU caustics attenuate convincingly in rock shadows and beneath the central arch, visibly wrap across live rock, plating corals, clam, and swimming fish, replace single-layer Voronoi webbing with depth-softened organic dispersion, and the sandbed shows crisp multi-scale aragonite grain with a natural front-glass bottom edge instead of a flat grey strip
- [x] #2 WebGPU water underside renders distorted total-internal-reflection of the reef below with localized overhead fixture hotspots, replaces uniform full-width vertical light curtains with localized LED cluster shafts, and bounds the rear water with a physically grounded dark tank back panel
- [x] #3 Upper-left heater/thermometer hardware no longer presents a sharp floating `-- °C` CG widget silhouette when telemetry is unavailable or in Zen/demo view, and visible in-tank hardware shows realistic wet specular/refraction, natural cable routing, and water-attenuated readout glow
- [x] #4 Hero reef fish (yellow tang, blue regal tang, ocellaris clownfish, royal gramma) display translucent rayed fin margins with backlit scattering, curved glossy eyes with crisp catchlights, non-plastic micro-textured skin, shadow-matched darkening inside the arch, and soft anemone tentacle occlusion/bounce contact on hosting clownfish
- [x] #5 Anemone, euphyllia, acan, chalice, Tridacna clam, plating Montipora/Turbinaria, branching SPS, and zoanthid/mound colonies exhibit fleshy subsurface scattering, non-repetitive organic tentacle/polyp variation, fine corallite/polyp relief, and blended encrusting rock bases with local AO and subtle color bounce
- [x] #6 Central live-rock arch and islands eliminate visible angular silhouette faceting and airbrushed coralline blending in favor of craggy porous limestone, scalloped coralline plates, and strong overhead-to-overhang directional shadow contrast
- [x] #7 WebGPU Max adds restrained optical realism (subtle depth-of-field rolloff, faint light-catching suspended micro-particulates, subtle actinic fluorescence dynamic range, and subtle fin-motion softness) while keeping WebGL fallback appearance unchanged and passing 1440x900 and 402x874 verification plus a follow-up blind realism review against `docs/more-realistic-reef-guide.png`
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Split all coral giveaways into separate Backlog tasks (AQ-238.1 through AQ-238.7) clearly detailing what was seen as wrong.
2. Fix WebGPU caustic shadow occlusion, depth-softened organic dispersion, and multi-surface projection onto rock, corals, clam, and swimming fish by wiring baked reef sky-visibility onto WebGPU sand and fish and refining `webgpu-caustics.ts`.
3. Upgrade WebGPU aragonite sand grain/ripple relief and replace the flat grey bottom strip on `sandEdge` with a granular, glass-refracted front substrate cross-section (`webgpu-sand.ts`, `webgpu-aragonite.ts`, `webgpu-surfaces.ts`).
4. Upgrade WebGPU water underside total-internal-reflection of the reef below, localize discrete overhead LED light shafts with outward fixture divergence, and ground the rear pane as a dark physical tank back wall (`webgpu-water.ts`, `webgpu-lighting.ts`, `webgpu-fixture.ts`).
5. Hide the 3D heater telemetry widget in Zen mode (`AquariumScene.tsx`) and upgrade `wall-heater.ts` hardware realism (naturally curved power cord, wet specular acrylic faceplate glaze, softer water-attenuated display readout).
6. Upgrade WebGPU live-rock relief, sharp-edged scalloped coralline plates, and strong overhang directional shadow contrast (`webgpu-rock.ts`, `webgpu-surfaces.ts`).
7. Upgrade hero fish shading, arch-shadow darkening, biological skin micro-texture, translucent backlit fin margins, glossy eyes with iris ring (`webgpu-fish-shading.ts`, `webgpu-fish-fins.ts`, `webgpu-species-polish.ts`, `webgpu-fish-cornea.ts`), and intricate velvety Tridacna clam mantle & encrusted shell (`webgpu-clam.ts`).
8. Enhance subtle sunlit waterborne micro-particulates and restrained real-camera optical polish (`webgpu-particles.ts`, `webgpu-depth-optics.ts`, `webgpu-bloom.ts`, `webgpu-lighting.ts`), keeping WebGL fallback untouched.
9. Add/update unit tests, run typecheck + full Vitest suite + production build, verify live WebGPU Max in Zen mode, and run a follow-up blind realism check.

10. Review AQ-238.1 through AQ-238.7 in sequence and repeat the guide comparison, production checks and full suite on the assembled reef.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented all non-coral WebGPU photorealism fixes and split all coral items into separate tasks AQ-238.1 through AQ-238.7 (leaving AC #5 and final coral+blind sign-off in AC #7 open until coral subtasks complete and Root reviews).

Objective verification:
- `npm run typecheck` (22 scripts): passed.
- `npx vitest run --maxWorkers=4`: 202/202 test files, 2,038/2,038 tests passed (including new tests for live 3D `setReefVisibility` binding on WebGPU sand/fish and Zen-mode 3D heater hiding).
- `npm run build` & `node scripts/check-reef-asset-manifests.mjs` (32 files): passed.
- Live WebGPU Max (`/?reefQuality=max`, `data-renderer="webgpu"`, 2x DPR) verified at both 1440x900 and 402x874 (Zen mode HUD & heater hidden, non-Zen curved-cord/glass-faceplate heater verified, Pause/Resume verified, 0 console errors) plus unchanged WebGL fallback (`?renderer=webgl`, 0 console errors).
- Fresh blind follow-up evaluation (`photo_authenticator`) confirmed improvements in waterline TIR, deep marine palette, suspended particulates, and removed Zen heater clutter; remaining giveaways are concentrated in the split coral subtasks (AQ-238.1..AQ-238.7) and further model/geometry limits.

Root verified all seven children on the combined branch at cb9f334. Repeated the bake byte-for-byte. Production Chrome at 2× DPR passed 1440×900 and 402×874 on both WebGPU Max and WebGL. Pause held, Resume advanced, Settings and Services opened and five links were present with no browser errors. An extra mobile capture initially saw one more frame, then the settled retest held at 142 for 2.4 seconds. Zen evidence is in docs/asset-evidence/aq238-7/reef.webp and phone.webp. The phone image is rotated upright. Only the reveal strip was hidden for the capture.

I compared the production Zen frames with the reef guide, then chose between 12 pairs of crops with randomized left and right positions before revealing the key. Ten pairs compared the full series with a58eb8c4. Two isolated contact lighting against AQ-238.6. I preferred the updated image in all 12. The raised chalice mouths and individual green filaments are especially clear. The contact shading is subtler, and some lit branch tips and torch ends still look stylized up close. This was an order-blinded review by the implementer. The original scene and each alternative used the same daylight, camera, time 0.25 and seed 24301 with no fish occluding the samples. The selection sequence was RRLLLRLRRRLR for the rose, torch, mint, Acan, chalice, Montipora, scroll, Acropora, zoanthids, mound, left contact and right contact. See docs/asset-evidence/aq238-1 through aq238-7 for the ordered comparisons and real-world references on the child tasks.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
After PR #215, the seven coral tasks complete the WebGPU Max reef review. The rose host responds to a visiting clownfish, colony surfaces have distinct growth and soft tissue, and the rock picks up local contact shadows and reflected color. Preserved the supplied models, WebGL fallback and original lighting channels. All 2,048 tests, typecheck, production build, 32 manifest files and 27 clip checks passed.
<!-- SECTION:FINAL_SUMMARY:END -->
