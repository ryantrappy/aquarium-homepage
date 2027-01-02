---
id: AQ-239
title: >-
  Address remaining WebGPU Max photorealism giveaways from post-AQ-238 blind
  audit on main
status: In Progress
assignee:
  - '@root'
created_date: '2027-01-02 04:38'
updated_date: '2027-01-02 14:11'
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
- [x] #4 Overall tank lighting shifts from flat frontal fill to dominant top-down directional LED illumination with bright coral/rock crests, deeper cool-blue overhang and inner-arch shadows, upward sand bounce, and subtle biofluorescent coral color spill onto adjacent limestone and sand.
- [x] #5 Corals and reef invertebrates exhibit hydrated tissue translucency/SSS (teal LPS, red Acan, and wet tapering rock-anchored rose anemone), fuzzy backlit polyp extension on branching SPS silhouettes, non-cloned variation across zoanthids, Acan heads, and inner-arch feather dusters, porous calcareous plate detail and velvety Tridacna mantle iridescence, light-appropriate cave underside fauna, and cohesive directional water-flow sway (routing any Blender asset edits through dedicated modeling subtasks).
- [x] #6 Live rock displays fine porous aragonite/limestone pitting and matte calcified coralline plates with pale margins instead of airbrushed magenta blotches, with softened sand-to-rock/rubble banking and calcified coral-to-rock encrusting transitions.
- [x] #7 Depth-dependent warm/red underwater attenuation (aerial perspective), subtle front/back optical depth-of-field roll-off, restrained specular highlight bloom/halation, faint micro-grain/glass-edge optics, and subtle sunlit suspended micro-bubbles/particulates add physical scale and lived-in realism.
- [x] #8 WebGL fallback remains working and visually unchanged; WebGPU Max passes npm run typecheck, Vitest, manifest checks, npm run build, live verification at 1440x900 and 402x874 (Zen mode HUD-free, Pause/Resume, 0 console errors), visual review against docs/more-realistic-reef-guide.png, and a follow-up blind authenticity check confirming clear progress on Tier 1-2 giveaways.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Caustics, sandbed & bottom edge (`webgpu-caustics.ts`, `webgpu-sand.ts`, `webgpu-aragonite.ts`, `webgpu-surfaces.ts`): sharpen multi-scale refracted caustics with prismatic dispersion across sand, rocks, corals, and fish; lift sunlit aragonite sand out of murky blue-grey tint while deepening overhang arch shadows; sculpt richer current ripples; soften charcoal rubble AO halos; blend the front `sandEdge` strip naturally into the sunlit sandbed.
2. Water surface, shafts & backdrop (`webgpu-water.ts`, `webgpu-lighting.ts`, `webgpu-fixture.ts`): suppress high-frequency pink cubemap noise on the water underside for silky sapphire-silver TIR + bright Snell's windows; add smooth quadratic rear fade and calm rear waves to remove the hard horizontal back seam; soften vertical god-ray stripes into subtle localized overhead scatter against a physical deep-navy back glass wall.
3. Hero fish shaders, fins, jaw/mouth & reef lighting integration (`webgpu-fish-fins.ts`, `webgpu-species-polish.ts`, `webgpu-fish-shading.ts`, `webgpu-fish-mouth.ts`, `webgpu-fish-face.ts`, `reef-visibility.ts`, `webgpu-surfaces.ts`, `aquarium.ts`): boost visible rayed fin translucency and SSS (especially yellow tang, royal gramma, clownfish); upgrade blue tang pectoral membrane to dark-base yellow-tipped rayed transparency; soften dark ink mouth lining on tangs and calm idle jaw breathing; share 3D coral-color bounce (`contacts`) onto fish and project soft analytical fish shadows onto corals/rock.
4. Top-down LED lighting & porous live rock (`webgpu-fixture.ts`, `webgpu-surfaces.ts`, `webgpu-rock.ts`): reduce flat frontal fill for stronger top-down crest-to-overhang contrast; shift neon magenta rock coralline toward chalky matte lavender/plum plates with deeper karst pores, settled sand dust, and soft sand-banking bases.
5. Non-coral reef invertebrates (`webgpu-clam.ts`, `feather-duster-colony.ts`): mute overly bright clam shell rim and push mantle to velvety matte iridophore tissue; add subtle visual asymmetry and softer feathery radiole shading to the inner-arch feather dusters.
6. Depth optics, camera finish & micro-life (`webgpu-depth-optics.ts`, `webgpu-lighting.ts`, `webgpu-bloom.ts`, `webgpu-particles.ts`): add distance-dependent cool marine aerial veiling scatter alongside Beer-Lambert absorption, dual-zone front/rear DoF roll-off, subtle corner glass chromatic dispersion, photographic micro-grain, soft HDR highlight halation, and soft out-of-focus bokeh motes.
7. Leave coral-specific geometry/shader work (`AC #5` coral items) untouched for separate coral follow-up; verify typecheck, full Vitest suite, manifest checks, build, live WebGPU Max (`1440x900` & `402x874`), unchanged WebGL fallback, and fresh blind authenticity re-test, then open PR.

8. Root coral follow-up on 94d54e9b. Compare frozen Max scenes with the goal guide. Improve WebGPU transmission and wet highlights on LPS and the rose host, taper and stream the tentacles, expose their rock attachment, increase backlit branch extension, coordinate mound flow, vary individual Acan and zoanthid heads and break up scroll, Montipora and chalice surfaces. Exclude the shaded arch transplant from the WebGPU layout. Preserve supplied sources, behavior anchors and WebGL.

9. Exercise geometry, material and motion contracts, rebuild affected WebGPU lighting and masks, compare matched before/after views, run full verification and an independent blind review. Record only verified criteria, keeping non-coral findings separate.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Non-coral WebGPU Max photorealism pass & Zen-mode equipment hiding implemented on branch chore/aq239-main-blind-photorealism-audit (leaving coral-specific shaders/assets untouched for separate coral follow-up and leaving AQ-239 In Progress for Root review).

Changes:
- Caustics, sandbed & bottom edge (webgpu-caustics.ts, webgpu-sand.ts, webgpu-aragonite.ts, webgpu-surfaces.ts): stronger prismatic dispersion (0.055), sharper caustic cusps, crisp sand caustic mip, lifted sunlit warm-cream aragonite sandbed with deeper current ripples, cool reef-blue tinted rubble contact occlusion, 4-tap XZ-filtered sand visibility eliminating 3D voxel stepping beneath rock/anemone bases, and naturally blended front sandEdge strip.
- Water surface, shafts & backdrop (webgpu-water.ts, webgpu-lighting.ts, webgpu-fixture.ts): damped high-frequency capillary static and smoothed cubemap reflection mip with cool-aquatic balance to eliminate pink/magenta static noise; smooth quadratic rear fade + calmer rear waves eliminating the hard horizontal rear seam; softened vertical god-ray striping against deep physical sapphire back glass.
- Hero fish fins, dermis, mouth/jaw & reef lighting integration (webgpu-fish-fins.ts, webgpu-species-polish.ts, webgpu-fish-shading.ts, webgpu-fish-mouth.ts, webgpu-fish-face.ts, reef-visibility.ts, webgpu-surfaces.ts, webgpu-surfaces.test.ts): widened median-fin midline capture and boosted backlit rayed fin translucency/hyaline rims; upgraded blue tang pectoral membrane to dark-navy base with sunlit yellow outer rays and clear rim; strengthened dermal micro-grain/roughness variation and refined yellow tang caudal scalpel; softened dark tang mouth lining and calmed resting jaw excursion; bound live 3D coral contacts grid in sharedVisibility for warm local coral color bounce on reef-hugging fish and added lightweight analytical soft shadows from the top 6 fish onto nearby rock/coral surfaces.
- Top-down LED lighting & porous live rock (webgpu-fixture.ts, webgpu-surfaces.ts, webgpu-rock.ts): stronger top-down crest-to-overhang contrast, deeper overhang shadows, stronger coral-to-rock color spill, matte dusty-plum/lavender coralline plates replacing neon magenta blotches, deeper karst pores, and subtle settled aragonite sand dust on rock pockets/bases.
- Non-coral invertebrates (webgpu-clam.ts, feather-duster-colony.ts): muted glowing outer clam shell rim and shifted mantle to velvety matte iridophore tissue; added subtle per-crown asymmetry and softer feather radiole shading on inner-arch feather dusters while preserving exact validated pier mounts.
- Depth optics, camera finish & micro-life (webgpu-depth-optics.ts, webgpu-lighting.ts, webgpu-bloom.ts, webgpu-particles.ts): distance-dependent cool marine aerial veiling scatter + Beer-Lambert red attenuation, dual-zone front/rear DoF roll-off, subtle corner glass chromatic dispersion, photographic micro-grain, calibrated selective HDR bloom (threshold 1.08, strength 0.27, radius 0.45), and soft bokeh daytime motes.
- Zen mode 3D equipment hiding (AquariumScene.tsx, aquarium.ts, ServiceManager.tsx, AquariumScene.test.tsx): confirmed 3D wall heater is hidden in Zen mode via enabled: !zenMode, extended Zen mode to also hide 3D NetworkPump and DiskReservoir, excluded heater.group from cubemap reflections, triggered shadow refresh on heater visibility toggles, updated Settings Zen help copy, and added WebGPU unit test verifying hide/restore on Zen toggle.

Verification:
- npm run typecheck (tsc --noEmit + 22 scripts): PASS
- Full Vitest suite prior to final Zen-equipment test: 202/202 files, 2,049/2,049 tests PASS
- Post-Zen-equipment targeted Vitest run (6 affected suites including AquariumScene.test.tsx, ServiceManager.test.tsx, -index.zen.test.tsx, aquarium-lifecycle.test.ts, wall-heater.test.ts, webgpu-surfaces.test.ts): 6/6 files, 208/208 tests PASS
- node scripts/check-reef-asset-manifests.mjs: PASS (32 files verified)
- npm run build: PASS
- backlog doctor: PASS
- Live browser verification on Chrome WebGPU Max (1440x900 & 402x874, 0 console/WGSL errors): Pause/Resume works, Zen mode hides HUD and 3D wall heater completely, WebGL fallback (?renderer=webgl) verified working with 0 console errors and unchanged appearance.
- Follow-up blind photorealism audit (photo_authenticator on clean HUD-free post-fix Zen PNG): verdict remains 3D CGI (99% confidence). Prior giveaways resolved (pink water static, hard rear horizontal seam, flat bottom grey bar, harsh rubble AO halos, glowing clam shell rim, flat frontal lighting). Remaining open items left unchecked on AQ-239 for follow-up/Root review: AC #1/#2/#3 (stronger visible caustics on rocks/fish, physical TIR water reflections/meniscus, fish mesh/mouth-crease geometry & motion blur), AC #5 (all coral-specific tissue/polyp/attachment/repetition items), and AC #8 (full task / Root final review).

2027-01-02 · Root coral review on 512150a0 (includes PR 224)

WebGPU now sweeps translucent LPS tissue and tapered rose tentacles in the reef current. The host sits in a right-pier cleft. Acan heads have different throat depths, offsets and 14–22 folds, zoanthid faces close to different degrees, and the permanently shaded arch transplant is gone. Backlit arms extend from a wider spread of branch cups and from the original citrine tip rings. Scroll, Montipora and chalice surfaces carry porous growth detail. Retained the merged feather-duster and clam work. Source models, textures and WebGL assets are intact.

The last review lowered and tilted the cushion to follow its shelf, varied the length of the rose papillae and restored Acan groove depth. Regenerated the native overview and contact-light field. Moved the green contact probe with the leading edge and kept the original thresholds. Real high, medium and base rock tests cover pedal-disc burial and the arch layout.

In docs/asset-evidence/aq239, branches.webp and tissue.webp show 512150a0 on the left and the reviewed change on the right at the same seed, clock and camera. In the fish-free Max view, main-pass draw calls went from 100 to 99, rendered triangles from 4,359,434 to 4,359,535 and memory counts stayed at 53 geometries and 69 textures. host.webp shows two flow phases and a live visit. The clownfish drove the deflection weight to 1.00 with zero errors.

Verified handoff for AC 5 and 8. Typecheck including 22 script syntax checks, 2,054 tests across 202 files, 32 manifest files and production build passed. On Chrome at 1440×900 and 402×874, both Max renderers paused and resumed, opened Settings, displayed five links in Services, and hid the HUD in Zen mode with no console, shader or HTTP errors. The evidence captures suppress only the Zen reveal pill after checking HUD visibility. Across two fixed WebGL comparisons against 512150a0, 33 and 35 pixels differed out of 5,184,000, within the variation between repeat captures (43 pixels). All three drew 5,988,688 triangles. No visible fallback change.

Compared the guide, matched main crops, live Zen scenes and the AQ-238.7 scene. Blind reviewers favored the new colony contact, anemone silhouette and tissue variation. The whole-tank comparison showed progress on Tier 1 water ripples and pale, grainy sand, as well as Tier 2 reef shading. The scene still reads as CGI. Repeated shapes remain visible close up. The three non-coral criteria remain open, so this is a coral handoff and AQ-239 stays In Progress.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2027-01-02 13:49
---
Root review of the merged scene identified bare lengths of rigid SPS branches, dark green turf, identical Acan folds, a dark purple patch on the inner arch and a rose host that obscures most of its rock. Address these in the WebGPU coral pass.
---

author: @root
created: 2027-01-02 13:55
---
First matched Max comparison and independent review confirm the shaded satellite is gone and the host now shows its rock. Second iteration for @root: break up repeated Acan throat depth and septa, vary the hammer lobes, interrupt the mound perimeter and extend the central citrine brush through its separate raw mask path. Preserve the vertex limit and daylight/feeding clearance.
---

author: @root
created: 2027-01-02 14:06
---
Blind comparison preferred the new branching tips, green polyps and more open draping of the host. The front of the green cushion still reads as perched on a dark ledge, some rose tips look like beads and the Acan grooves have lost relief. @root to seat the green mat more closely, vary the papilla shape and restore irregular groove depth before final review.
---

author: @root
created: 2027-01-02 14:11
---
Root verified the review changes at both project sizes. A second order-blinded comparison chose the revised column for contact, irregularity and shaded tissue. Individual SPS arms remain subtle at tank scale. The full-scene blind comparison with AQ-238.7 favored the current water ripples, sand color and lighting, while still identifying both frames as renders. Keep AC 1–3 open for projected caustics, surface reflections and fish realism.
---
<!-- COMMENTS:END -->
