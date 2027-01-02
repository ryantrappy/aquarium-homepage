---
id: AQ-238
title: Address WebGPU Max photorealism giveaways from blind Zen-mode visual audit
status: To Do
assignee:
  - '@Sol'
created_date: '2027-01-02 02:08'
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
- [ ] #1 WebGPU caustics attenuate convincingly in rock shadows and beneath the central arch, visibly wrap across live rock, plating corals, clam, and swimming fish, replace single-layer Voronoi webbing with depth-softened organic dispersion, and the sandbed shows crisp multi-scale aragonite grain with a natural front-glass bottom edge instead of a flat grey strip
- [ ] #2 WebGPU water underside renders distorted total-internal-reflection of the reef below with localized overhead fixture hotspots, replaces uniform full-width vertical light curtains with localized LED cluster shafts, and bounds the rear water with a physically grounded dark tank back panel
- [ ] #3 Upper-left heater/thermometer hardware no longer presents a sharp floating `-- °C` CG widget silhouette when telemetry is unavailable or in Zen/demo view, and visible in-tank hardware shows realistic wet specular/refraction, natural cable routing, and water-attenuated readout glow
- [ ] #4 Hero reef fish (yellow tang, blue regal tang, ocellaris clownfish, royal gramma) display translucent rayed fin margins with backlit scattering, curved glossy eyes with crisp catchlights, non-plastic micro-textured skin, shadow-matched darkening inside the arch, and soft anemone tentacle occlusion/bounce contact on hosting clownfish
- [ ] #5 Anemone, euphyllia, acan, chalice, Tridacna clam, plating Montipora/Turbinaria, branching SPS, and zoanthid/mound colonies exhibit fleshy subsurface scattering, non-repetitive organic tentacle/polyp variation, fine corallite/polyp relief, and blended encrusting rock bases with local AO and subtle color bounce
- [ ] #6 Central live-rock arch and islands eliminate visible angular silhouette faceting and airbrushed coralline blending in favor of craggy porous limestone, scalloped coralline plates, and strong overhead-to-overhang directional shadow contrast
- [ ] #7 WebGPU Max adds restrained optical realism (subtle depth-of-field rolloff, faint light-catching suspended micro-particulates, subtle actinic fluorescence dynamic range, and subtle fin-motion softness) while keeping WebGL fallback appearance unchanged and passing 1440x900 and 402x874 verification plus a follow-up blind realism review against `docs/more-realistic-reef-guide.png`
<!-- AC:END -->
