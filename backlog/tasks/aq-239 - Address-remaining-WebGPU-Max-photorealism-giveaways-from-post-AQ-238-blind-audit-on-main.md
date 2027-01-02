---
id: AQ-239
title: >-
  Address remaining WebGPU Max photorealism giveaways from post-AQ-238 blind
  audit on main
status: To Do
assignee: []
created_date: '2027-01-02 04:38'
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
ordinal: 89000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## Context
After merging all AQ-238 fixes and coral subtasks (PRs #215-#222, AQ-238 and AQ-238.1-AQ-238.7) into `origin/main` (`632d5679`), the blind photorealism authenticity test was re-run against a clean HUD-free Zen-mode WebGPU Max capture (`/?reefQuality=max`, 2x DPR, 0 console errors).

A fresh blind read-only visual evaluator (`photo_authenticator`) with zero prior project context judged the frame as a **3D CGI render (99%+ confidence)** and delivered a prioritized, pixel-level breakdown of the remaining giveaways. This task tracks resolving those remaining photorealism gaps against the target visual bar in `docs/more-realistic-reef-guide.png` (routing any Blender mesh/rig/texture changes through dedicated `modeling` subtasks while keeping the WebGL fallback unchanged).

## Prioritized Blind-Audit Giveaways (`origin/main` `632d5679`)

### Tier 1 — Immediate Giveaways (<1 second)
1. **Procedural caustics, flat sandbed & bottom border bar:** Single-scale soft Voronoi/cellular webbing concentrated on the sand while mostly absent from fish flanks, upper rocks, olive scroll plate, and corals; caustics remain bright behind/under the arch without crisp overhang umbra/penumbra occlusion; flat mottled blue-grey sand plane with isolated crisp white pebbles; perfectly level uniform grey speckled bar along the bottom ~1.5% edge.
2. **Water surface plane, god rays & backdrop:** Top ~13% reads as a flat horizontal quad with uniform pink/white/blue noise ripples terminating in a razor-sharp horizontal rear seam against the dark navy gradient; underside shows noisy pink/purple static instead of coherent total-internal-reflection (TIR) mirror reflections of the interior reef broken by bright Snell's windows; evenly spaced vertical god rays contradict crystal-clear foreground water alongside stark pinpoint white dust dots.
3. **Fish anatomy, shaders, poses & lighting integration:**
   - *Yellow tang (upper left):* Smooth satin-matte vinyl skin lacking micro-scale relief; opaque rubbery fins missing translucent rayed membranes and subsurface scattering (SSS); stylized curved mouth crease, bead-like eye, flat painted white caudal spine, and front-right studio-like lighting.
   - *Blue tang (upper right):* Uncanny head-on open O-mouth stare with bulging eyes, stiff smooth periwinkle pectoral paddles, sharp polygonal ventral/anal tips, and a distracting jagged grey/black shape behind its left flank (background Banggai cardinalfish overlap reading as mesh clipping).
   - *Ocellaris clownfish (upper-mid right):* Glossy bead shader with crisp sticker-like white bars, opaque fins without glassy outer margins, no pectoral motion blur, and missing distance-appropriate blue attenuation.
   - *Royal gramma (lower left in front of red Acan):* Smooth purple-to-yellow gradient with opaque fins; reads floating/composited with no shadow cast onto the red coral and no warm red bounce on its belly.

### Tier 2 — Strong Mid-Level Giveaways (2-5 seconds)
4. **Lighting balance:** Even frontal fill flattens tank depth instead of dominant top-down directional LED lighting with blazing coral crests, deep cool-blue overhang/arch shadows, cool upward sand bounce, and biofluorescent coral color spill onto neighboring limestone/sand.
5. **Coral/invertebrate tissue translucency, fuzzy SPS polyps & biological variety:**
   - *Branching SPS (purple left, pink right, matte green center, purple mid-right):* Hard ceramic/clay-like branches with painted white tips still lacking fuzzy backlit polyp extension softening silhouettes.
   - *Teal LPS (lower left):* Matte rubbery tubes/rings lacking swollen jelly-translucent tissue and glowing fluorescent tips.
   - *Pink anemone (lower right):* Uniform-diameter opaque pastel-pink rubber fingers radiating symmetrically from a dark rock bit on open sand rather than wet tapering gelatinous tentacles leaning in tank flow from a rock crevice.
   - *Red Acan/Lobophyllia (lower left) & Blue/Orange Chalice (bottom left):* Duplicated circular Acan heads with dry waxy pleats lacking hydrated translucency; mid-poly blue chalice silhouette with crisp painted orange dots and unblended cutout rock borders.
   - *Zoanthids (4 patches):* Repetitive instanced rosettes with stiff needle-like skirts and uniform sizes instead of mixed mature/closed/bud heads on creeping fleshy coenenchyme.
   - *Olive scroll & brown Montipora plates:* Smooth painted-plastic/terracotta sheets; olive plate has evenly sprinkled tiny yellow bead-dots and an abrupt rock join.
   - *Green bushy mound (mid-right) & dark purple arch-underside tuft:* Green mound reads as crisp dark-interior turf rather than silky current-bent polyps; dark purple photosynthetic coral pasted under the dark arch ceiling looks biologically misplaced.
   - *Blue Tridacna clam (bottom right) & inner-arch pair:* Waxy clam folds with overly crisp grey-white shell rim; the two symmetric inner-arch feather-duster crowns read as cloned spiky urchins.

### Tier 3 — Rockwork & Seams
6. **Live rock porosity, coralline & clipping seams:** Low-frequency dark charcoal arch sculpt with blurred/stretched surface noise and airbrushed magenta coralline blotches; abrupt rock/rubble-to-sand clipping with dark AO halos and corals appearing seated on rock rather than calcifying out of it.

### Tier 4 — Camera, Optics & Micro-Life
7. **Water optics & photographic finish:** Missing progressive depth-dependent warm/red attenuation (aerial perspective) across distant fish/corals, infinite edge-to-edge CG sharpness lacking subtle front/back DoF roll-off, understated highlight bloom/halation, and no faint photographic sensor micro-grain or glass-edge optics.
8. **Lived-in micro-life & unified current:** Hyper-clean water volume lacking cohesive directional water flow across soft corals/polyps and suspended micro-bubbles/plankton catching overhead light.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Multi-scale refracted caustics with subtle chromatic dispersion project visibly onto upward-facing rocks, corals, fish, and sand with crisp overhang/arch shadow occlusion; the sandbed shows gentle current ripples, mounded rock-base drifts, and fine aragonite grain without an artificial straight grey bottom border bar.
- [ ] #2 The top water surface displays physically displaced refractive waves with coherent total-internal-reflection (TIR) mirror reflections of the interior reef and bright Snell's windows under overhead LEDs, eliminating the flat pink-noisy quad appearance and razor-sharp rear horizontal seam, while replacing uniform open-ocean god rays with a plausible physical tank backdrop and localized directional backscatter.
- [ ] #3 Hero reef fish feature translucent fin membranes with visible fin rays and subsurface scattering (especially yellow tang), fine dermal/scale micro-relief, natural grazing beak/corneal optics, avoidance of uncanny dead-on open-mouth camera stares and confusing background silhouette overlaps (blue tang), and integrated underwater lighting with local cast shadows, caustic shimmer, and warm coral bounce (royal gramma).
- [ ] #4 Overall tank lighting shifts from flat frontal fill to dominant top-down directional LED illumination with bright coral/rock crests, deeper cool-blue overhang and inner-arch shadows, upward sand bounce, and subtle biofluorescent coral color spill onto adjacent limestone and sand.
- [ ] #5 Corals and reef invertebrates exhibit hydrated tissue translucency/SSS (teal LPS, red Acan, and wet tapering rock-anchored rose anemone), fuzzy backlit polyp extension on branching SPS silhouettes, non-cloned variation across zoanthids, Acan heads, and inner-arch feather dusters, porous calcareous plate detail and velvety Tridacna mantle iridescence, light-appropriate cave underside fauna, and cohesive directional water-flow sway (routing any Blender asset edits through dedicated modeling subtasks).
- [ ] #6 Live rock displays fine porous aragonite/limestone pitting and matte calcified coralline plates with pale margins instead of airbrushed magenta blotches, with softened sand-to-rock/rubble banking and calcified coral-to-rock encrusting transitions.
- [ ] #7 Depth-dependent warm/red underwater attenuation (aerial perspective), subtle front/back optical depth-of-field roll-off, restrained specular highlight bloom/halation, faint micro-grain/glass-edge optics, and subtle sunlit suspended micro-bubbles/particulates add physical scale and lived-in realism.
- [ ] #8 WebGL fallback remains working and visually unchanged; WebGPU Max passes npm run typecheck, Vitest, manifest checks, npm run build, live verification at 1440x900 and 402x874 (Zen mode HUD-free, Pause/Resume, 0 console errors), visual review against docs/more-realistic-reef-guide.png, and a follow-up blind authenticity check confirming clear progress on Tier 1-2 giveaways.
<!-- AC:END -->
