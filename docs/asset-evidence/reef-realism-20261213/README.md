# Reef Fresh photo review

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-134, AQ-135, AQ-136, AQ-137, AQ-138, AQ-139, AQ-140, AQ-141, AQ-142, AQ-143, AQ-144, AQ-145
Owner: @root
Updated: 2026-12-13
Upstream: docs/requirements.md, docs/photorealism-reference.md
Downstream: src/rendering/scene/aquarium.ts, src/rendering/scene/fish-flex-material.ts, src/rendering/scene/reef-growth.ts, src/rendering/scene/reef-fresh.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Local captures and runtime checks. Backlog controls acceptance.
> - **Summary**: Each numbered frame includes the previous changes. The linked animal photographs are external references.

Use the five example links and a 1440 × 900 viewport at 1×. Append `?lookdev=1&seed=24301&time=0.25&preset=full-scene&labels=off&reefQuality=max` to the local app URL. Wait for the assets to load and call `window.__AQUARIUM_LOOKDEV__.renderFrozen()`. See the [previous reef](../reef-realism-20261212/7.png) for the starting composition. These changes operate on runtime copies of the supplied assets.

## 1. Fish materials · AQ-134

[View the fish pass](1.png). The [yellow tang](https://commons.wikimedia.org/wiki/File:Yellow_tang_01.jpg) keeps yellow beneath its belly. The [blue tang](https://commons.wikimedia.org/wiki/File:Paletten-Doktorfisch_(Paracanthurus_hepatus).jpg) keeps a darker band across its back. The eye still catches the overhead light. Separate pectoral membranes transmit more of the background. Fins sharing the body mesh use a thickness estimate and diffuse backlighting while retaining opaque depth. The shading leaves the original pigment maps intact.

## 2. Hammer coral · AQ-135

[View this pass](2.png). The [hammer reference](https://commons.wikimedia.org/wiki/File:Euphyllia_ancora,_tent%C3%A1culos.jpg) shows bends at the ends of separate, inflated tentacles. The ten heads now have continuous stems that widen into curved caps. Each head follows the axis between its original base and lip. The pedestal and lower walls remain in place. The new tissue uses its own vertex colors and the existing motion shader. Both Max and Standard show separate green and golden folds.

## 3. Acropora · AQ-136

[View this pass](3.png). The [staghorn photo](https://commons.wikimedia.org/wiki/File:Staghorn-coral-1.jpg) shows tapered branches and rows of raised cups. Across six Acropora colonies, the renderer estimates the stem surface over a twig-width neighborhood, draws the sides inward farther up each branch and highlights the existing cup rims. The bottom fifth stays fixed. An earlier test narrowed the outermost twigs too far. The revised shape keeps these tips visible. Standard retains more grain than Max. The regenerated Max overview skips 651,643 triangles at the wide camera.

## 4. Torch coral · AQ-137

[View this pass](4.png). Compare the canopy at [0.25 seconds](4.png) and [2.75 seconds](4move.png). The [green torch photograph](https://commons.wikimedia.org/wiki/File:Green_Torch_Coral_(Euphyllia_glabrescens)_(8454197308).jpg) shows overlapping stems with pale beads. The stems now rise and bend together with smaller individual curls. The tips lag the shared current. Both the colony base and the separate host anemone retain their earlier placement and motion settings.

## 5. Swim headings and depth · AQ-138

[View this pass](5.png). The wide view uses the swimmers’ checked headings. Only the fish inspection camera forces a broadside. At the reference seed, the yellow tang, cardinalfish, gramma, clownfish and blue tang start at 119°, 279°, 87°, 245° and 111°. Their depths span 0.665 to 1.526 world units. The blue tang moved forward from 0.565 to 1.151. Switching to fish macro and back preserved all five poses exactly. Live checks covered five links, both dialogs, pause, resume and reduced motion.

## 6. Zoanthids · AQ-139

[View this pass](6.png). The [button polyp photograph](https://commons.wikimedia.org/wiki/File:Zoanthid.jpg) shows neighboring skirts meeting above the stalks. The five parent colonies and six rock patches now have a mix of raised rims, wide discs and shorter buds. Position and phase together identify each stalk and its skirt in the compressed Standard meshes. Original foot vertices stay fixed. The [Standard capture](standard.png) shows the same arrangement as Max.

## Final checks

The production build, typecheck, 21 script syntax checks and all 1,179 tests across 90 files passed. The Max build displayed five links, opened both dialogs and held the frame through Pause and reduced motion. Motion resumed on request. Regenerate the reef visibility and overview files with `node scripts/bake-reef-light.mjs` after changing geometry.

On the local M4, headless Chrome rendered Max at 1440 × 900 CSS pixels and a 2880 × 1800 buffer. After 24 warmup frames, 120 animation frame intervals averaged 35.3 ms with a median of 33.3 ms and a 95th percentile of 50.0 ms. This single run still exceeds the 16.7 ms goal. It does not establish a speedup or measure native M3 Air performance.

## Goby turning through the burrow view · AQ-140

[Compare the goby from four angles](goby-turn.png). In the live aquarium the fourth and later distinct species start as temporary flat artwork. The preview turns by scaling the root along X, with a minimum magnitude of 0.28. The 3D fish uses that same axis for thickness. Previously the preview scale survived the switch to a skinned model. Turning toward the camera made this particularly visible.

For the comparison, a local browser harness delayed the final two model responses and held their previews head-on. It then paused the live aquarium and staged the fish at the registered anchors. At 1440 × 900 and Max the harness captured side, oblique, front and rear views. The goby root changed from 0.28 to 1 after the fix. The camera and poses were controlled for review. The ordinary frozen screenshot path rebuilds the roster after loading and misses this transition.

The lifecycle regression forces the paused preview to face the viewer, then checks the same root, swim heading, unit scale and service identity after loading. The test failed before the fix and passed afterward. Typecheck and 89 focused checks passed.

## Clownfish turning at the anemone · AQ-141

[Compare the clownfish from four angles](clownfish-turn.png). The shared loading fix also removes the negative X scale of a left-facing preview. The lifecycle tests cover both a paused, head-on goby and a moving, mirrored clownfish. They check five headings on each loaded fish, preserving rotation and a positive unit determinant.

For a separate live check, the fourth and fifth example fish were the clownfish and goby. The harness delayed their GLB responses, sampled 1,004 animation frames and left the swim routes and headings under simulation control. All three root scale components stayed at 1 throughout. Across 709 samples within 0.36 units of the host, the clownfish turned to within one degree of both the forward and rear headings. Five links remained present.

The final production build, typecheck, 21 script checks and all 1,181 tests passed. On the production build the two fish loaded with working links, Pause and reduced motion held a stable frame, Resume restored motion and both dialogs opened. No source geometry or Blender files changed.

## Three more fish through turns · AQ-142

[Compare the wrasse, angelfish and anthias](width.png). In Max at 1440×900, a test harness held previews head-on while delaying the three GLBs. To reproduce the earlier behavior the harness omitted the X reset in its browser response. The three service fish and three anthias schoolmates all inherited 0.28 in that run. They all loaded at 1 with the reset. The camera followed side, 35°, front and rear poses at the same clip time and location.

The supplied bodies have distinct full-width profiles. Maximum body widths excluding separate pectorals were about 15%, 17% and 16% of model length respectively. The narrow heads in the first column came from the preview. Kept those original proportions and extended the lifecycle test to each species, including signed oblique previews. All 63 lifecycle checks and typecheck passed.

## Clownfish fin attachment · AQ-143

[Compare the stroke from the side and front](clownfish-fins.png). Both runs use the restored body width. With the supplied clip alone, the left pectoral tip crossed the centerline at 0.25 seconds. Its bone pivot is near the snout. The corrected stroke rotates about the membrane attachment on each flank and bounds the inward sweep even during steering.

The regression sampled both free edges of the shipped skin in the parent joint frame at 60 Hz for two seconds each of straight swimming and full turns in both directions. The edges remained more than 0.22 model units from the centerline on their own side. Typecheck and 80 focused checks passed. In a separate 12.2-second live Max recording, the fish turned both ways within 0.26 world units of the host across 733 sampled frames. No Blender or GLB edits.

## Banggai cardinalfish at hover · AQ-144

[Compare the fin beats](cardinalfish-fins.png). The pectoral bones already moved, but the inward beat was hidden inside the body and the ray texture was faint. A 1.5 Hz sweep follows active simulation time, allowing the torso to keep its slow hover. Only the transparent Banggai fin material gets stronger rays. The gaps remain clear.

Both free edges of the real skin stayed outside a 0.132-unit lateral radius in the same 360 poses as the clownfish test. An 8.5-second live camera check sampled 511 frames including slow swimming at 0.040 world units per second. The left fin rotated during the run and held an identical position and orientation while paused for 15 browser frames. Typecheck and 91 focused checks passed.

## Foreground hammer tissue · AQ-145

[Compare the hammer at the same magnification](hammer.png) and [see the Max tank](reef.png). The curved caps now turn back on rounded ends, with pale margins over amber stems. The [reference photo](https://commons.wikimedia.org/wiki/File:Euphyllia_ancora,_tent%C3%A1culos.jpg) shows a stronger glow along those edges. The renderer approximates the effect with graded vertex opacity and a soft rim. It draws the solid foot first and orders the polyps from back to front for the front glass. The stems and tips sway together, leaving the base anchored.

The Max and Standard development cameras showed the folded ends with no asset failures. Also checked the full tank, cursor zoom and moving colony on the local production build. Regenerated visibility, verified the pedestal, tip heights and opacity, and passed 1,186 tests, typecheck, 21 script checks and the production build. Five example links, both dialogs, pause, resume and reduced motion passed. At 1440 × 900 and 2× resolution, 120 Max production frame intervals had a median of 33.3 ms and a 95th percentile of 50.0 ms. The 16.7 ms target remains open.
