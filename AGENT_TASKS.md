# Aquarium Homepage — Root Handoff

<!-- AGENT_DOC_METADATA
Category: Governance / Checkpoint
Status: Active
Authority: Binding Checkpoint; Backlog controls acceptance
Backlog: AQ-239, AQ-238, AQ-238.7, AQ-238.6, AQ-238.5, AQ-238.4, AQ-238.3, AQ-238.2, AQ-238.1, AQ-173.3, AQ-173.2, AQ-173.1, AQ-223.1, AQ-167.2, AQ-167.1, AQ-224.1, AQ-171.1, AQ-205.1, AQ-193.1, AQ-183.1, AQ-196.1, AQ-233, AQ-194, AQ-70.11.16, AQ-70.11.15, AQ-70.11.14, AQ-70.11.13, AQ-70.11.12, AQ-70.11.11, AQ-224, AQ-223, AQ-222, AQ-221, AQ-193, AQ-199, AQ-209, AQ-190, AQ-188, AQ-187, AQ-186, AQ-185, AQ-184, AQ-183, AQ-167, AQ-166, AQ-165, AQ-164, AQ-163, AQ-161, AQ-159, AQ-157, AQ-17.2, AQ-17, AQ-16, AQ-154, AQ-155, AQ-70.9, AQ-70.10, AQ-153, AQ-152, AQ-150, AQ-82.1, AQ-70.11.9, AQ-70.11.8, AQ-70.8.3, AQ-70.11.2, AQ-70.11.3, AQ-70.11.1, AQ-19.1, AQ-70.8.2, AQ-70.8.1, AQ-70.6.1, AQ-70.6.2, AQ-149, AQ-148, AQ-147, AQ-146, AQ-145, AQ-144, AQ-143, AQ-142, AQ-141, AQ-140, AQ-139, AQ-138, AQ-137, AQ-136, AQ-135, AQ-134, AQ-133, AQ-132, AQ-131, AQ-130, AQ-129, AQ-128, AQ-127, AQ-126, AQ-125, AQ-124, AQ-123, AQ-122, AQ-70.3, AQ-70.6, AQ-87, AQ-103, AQ-109, AQ-39, AQ-43, AQ-121, AQ-120, AQ-119, AQ-44, AQ-49, AQ-54, AQ-59, AQ-70.2, AQ-70.7, AQ-70.13, AQ-74, AQ-86, AQ-104, AQ-105, AQ-106
Owner: @root
Updated: 2027-01-02
Upstream: AGENTS.md, agent_scratch.md, docs/requirements.md
Downstream: Current implementation and review work
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Governance / Checkpoint
> - **Status**: Active
> - **Authority**: Binding checkpoint. Backlog controls task acceptance.
> - **Summary**: Root review checkpoints, remaining work, and restart context.

## AQ-239 coral review — 2027-01-02

Root verified the WebGPU coral changes on `codex/aq239-coral` against `512150a0` after PR #224. Compare the [branch tips and green colony](docs/asset-evidence/aq239/branches.webp) and [tissue and rock contact](docs/asset-evidence/aq239/tissue.webp). The left column shows main and the right shows this change. The [rose anemone](docs/asset-evidence/aq239/host.webp) shows two current phases followed by a live clownfish visit.

The [laptop](docs/asset-evidence/aq239/reef.webp) and [phone](docs/asset-evidence/aq239/phone.webp) views show WebGPU Max in Zen mode. Both renderers passed Pause, Resume, Settings, Services and Zen checks at both project sizes. Typecheck, 2,054 tests, asset checks and the production build passed. Blind reviews favored the updated rock contact and tissue detail. The scene still reads as rendered.

AQ-239 remains In Progress. Criteria 5 and 8 are verified. Resume at criteria 1–3 for caustics, water reflections and fish realism. Deployment stays with the owner.

## Coral detail and rock contact — 2027-01-01

Root reviewed AQ-238.1 through AQ-238.7 in sequence on top of `a58eb8c4`. Review the seven stacked changes in order, starting with [PR #216](https://github.com/ryantrappy/aquarium-homepage/pull/216). The last branch is `codex/aq238-7-rock-contact`. Deployment remains with the owner.

Compare the [rose host](docs/asset-evidence/aq238-1/compare.webp) and [clownfish visit](docs/asset-evidence/aq238-1/contact.webp), [torch, hammer and mint heads](docs/asset-evidence/aq238-2/compare.webp), [Acan and chalice](docs/asset-evidence/aq238-3/compare.webp), [plates and scroll](docs/asset-evidence/aq238-4/compare.webp), [Acropora](docs/asset-evidence/aq238-5/compare.webp), [zoanthids and green mound](docs/asset-evidence/aq238-6/compare.webp) and [rock contact](docs/asset-evidence/aq238-7/compare.webp). Paired views show the earlier version on the left. Rerun `node scripts/bake-reef-light.mjs --webgpu` when colony shapes or placements change.

The final [laptop](docs/asset-evidence/aq238-7/reef.webp) and [phone](docs/asset-evidence/aq238-7/phone.webp) images show live WebGPU Max in Zen mode. Both project sizes passed Pause, Resume, Settings and five service link checks on WebGPU and WebGL. Typecheck, all 2,048 tests, the production build, 32 manifest files and 27 runtime clips passed. The order-blinded comparison against the [guide](docs/more-realistic-reef-guide.png) favored the revised crops. Bright tips can still look stylized at close range.

## Clam clearance at the right pier — 2027-01-01

AQ-173.3 is reviewed. The shell, sand mound, navigation bounds, tap target and baked WebGPU lighting share the new mount. Its foot casts a scalloped contact shadow. [Compare closing and open views](docs/asset-evidence/aq173-3/mount.webp) with the old placement on the left. Nine poses on each reef pack clear both the arch and rubble. Both screens passed live taps, controls, reduced motion and WebGL. All 2,037 tests passed. Compare the mantle and shell materials with the guide next. Max performance and benthic foraging remain open.

## Direct clam taps — 2027-01-01

AQ-173.2 is reviewed. The WebGPU click and touch path resolves foreground fish and reef geometry on actual clam hits, bypassing the clam's own swimming envelope. The envelope still protects fish. Seven of seven traced taps reached the visible surface and cooldown held. [Production sequences](docs/asset-evidence/aq173-2/tap.webp) show desktop then phone, before and after in each pair. The phone crop is rotated upright. Both sizes passed Pause, reduced motion after loading, controls, links and fallback. All 2,035 tests passed. Next check the rear valve against the right live rock through a full closure. Keep Max performance and bottom-dweller foraging in the queue.

## Clam mantle clearance — 2027-01-01

AQ-173.1 is reviewed. The mantle draws toward its hinge before it sinks past the scallops. [Compare three stages](docs/asset-evidence/aq173-1/fold.webp) with the old motion on the left. Root verified the three asset packs, both project sizes, link and control checks and all 2,033 tests. A tap on visible tissue can still hit the clam’s own navigation bounds. Fix that in AQ-173.2, then check the rock protruding through the rear valve. Foraging and Max frame times remain open. Owner handles deployment.

## Reflected light under the reef arch — 2027-01-01

AQ-223.1 is reviewed. The lower glass catches a filtered reflection from the existing sand caustics. The rear bed picks up indirect daylight with less spill beyond the outer fixtures. [Compare both sizes](docs/asset-evidence/aq223-1/contact.webp) with the earlier version at left. Root checked the mesh profile, four wave phases, both habitats and controls. The 2,029 tests and build passed. Inspect the right-front clam during a flinch next. Max performance and benthic foraging remain open. Owner handles deployment.

## Flexible pectoral fins on 32 WebGPU fish — 2027-01-01

AQ-167.2 is reviewed. Both reef and Rio Negro fish flex their fins through each stroke and settle at rest. Compare the [mandarin in motion](docs/asset-evidence/aq167-2/stroke.webp) and [mandarin and clownfish edges](docs/asset-evidence/aq167-2/edges.webp) with the original on the left. All 2,028 tests passed. Root verified both project sizes in both tanks, reef fallback, reduced motion and service navigation. Draw, triangle and texture counts held steady. Review the abrupt rear sand contact under the reef arch next. Retain the separate Max performance and foraging tasks. Owner handles deployment.

## Pectoral steering and support — 2026-12-31

AQ-167.1 is reviewed. The 27 common WebGPU rigs use relative speed, steering, braking and the perch signal. Specialist propulsion and WebGL retain their original drives. [Controlled mandarin comparison](docs/asset-evidence/aq167-1/rowing.webp) shows before on the left, new on the right. [Two hawkfish poses](docs/asset-evidence/aq167-1/perch.webp) show the old stroke above and support below. Production checks passed at both sizes in both tanks and on the reef fallback, alongside all 2,005 tests, type, asset, build and Backlog checks. The free edges still move as rigid blades. Review membrane flex separately and retain the Max frame time measurements in AQ-224.1. Owner handles deployment.

## Living radial polyps on seven WebGPU colonies — 2026-12-31

AQ-224.1 fits short groups of 12 tentacles to 909 selected openings on Max. The measured rings keep steep and distorted cups recessed. Motion follows the shared current and feeding and night responses. The native overview includes all soft faces, and the rigid cups cast shadows. No Blender, GLB or WebGL changes. The [matched detail](docs/asset-evidence/aq224-1/cups.webp) shows the old version above the new one. The [feeding clip](docs/asset-evidence/aq224-1/feeding.webp) uses the real controller with eight staged plankton samples. See the [desktop](docs/asset-evidence/aq224-1/reef.webp) and [phone](docs/asset-evidence/aq224-1/phone.webp).

Root reviewed Max and Standard close-ups through a feeding response, actinic and daylight tank views, both production viewports, the five links, controls, fallback and reduced motion. WebGPU Max comparison frames use 115 draws and 84 textures as before, with triangles rising from 4,154,299 to 4,259,805. Production desktop Max at 2× DPR averaged 41.94, 41.94 and 39.07 ms per frame over three 180-frame samples. AQ-203 remains open. All 1,972 tests, typecheck, asset checks, 27 clips, build and Backlog integrity passed. Fine pectoral control is pending. The owner handles deployment.

## Daylight across the fish and reef — 2026-12-31

AQ-171.1 uses a periodic refraction bake in the green channel of the existing WebGPU caustic texture. Fish, coral, rock and the bed share projection scale and live wave and pump clocks. Daylight blends blue return into the water, arch and sand. Local pellet ripples stay on the bed. The [comparison](docs/asset-evidence/aq171-1/daylight.webp) shows the earlier frame above the new one. See the [moving arch](docs/asset-evidence/aq171-1/refraction.webp), [desktop](docs/asset-evidence/aq171-1/tank.webp) and [phone](docs/asset-evidence/aq171-1/phone.webp).

Root reviewed four matched times, Standard, sunset and actinic on Apple Metal. Max still draws 115 calls, 4,154,299 triangles and 84 textures in the five-fish review. The matched Rio Negro frame was pixel-identical. Production checks covered both sizes, fallback, five links, pause, settings and reduced motion. A socket report timed out during simultaneous recording. All six cases passed in isolation and all 1,969 tests passed on repeat. Typecheck, assets, clips, build and Backlog integrity passed. Further Acropora polyp motion is pending. Deployment stays with the owner.

## Reliable checks of the coral packages and assembled reef — 2026-12-31

AQ-205.1 addresses nine timeouts in [the coral verification run](https://github.com/ryantrappy/aquarium-homepage/actions/runs/53017091279). The 11 GLB round trips still compare every byte. The two-worker local total for those cases fell from 6.67 seconds to 0.87 seconds, then 0.55 seconds on repeat. Only the full assembly and five-colony mesh integration tests now have a 20-second limit.

Root verified a one-byte change at three offsets and truncation fail. Both new runs passed 52 focused checks. All 1,966 local tests, typecheck, manifests, clip validation and the build passed. There is no runtime change.

## Continuous jaws through a feeding strike — 2026-12-31

AQ-193.1 closes the paired snout seams on the WebGPU royal gramma and Banggai cardinalfish. Both use their own hinged jaws. The 18 atlas-mapped reef fish now receive recessed mouth shading. The authored GLBs and WebGL remain unchanged.

Root compared [matched bites, before on the left](docs/asset-evidence/aq193-1/mouths.webp), [a controlled gramma strike](docs/asset-evidence/aq193-1/strike.webp) and [the full tank](docs/asset-evidence/aq193-1/tank.webp). Four poses of each repaired jaw have paired edges after skinning. The five-fish view adds eight triangles and no draws. The current main integration passed 1,966 tests, the production build and both review sizes. Owner handles deployment.

## Reflected light on the reef fish eyes — 2026-12-31

AQ-183.1 ties corneal reflections to the tank LEDs and the view of each eye. The shader uses the mapped eye region on 18 supplied reef fish. It leaves the surrounding pigment, roughness, fins, separate eyes, eels, freshwater fish and WebGL intact.

Root reviewed [the five default fish before and after](docs/asset-evidence/aq183-1/eyes.webp), [a controlled turn](docs/asset-evidence/aq183-1/turn.webp), [actinic light](docs/asset-evidence/aq183-1/actinic.webp) and [the full view](docs/asset-evidence/aq183-1/tank.webp). Both sizes, the build, asset checks, production controls and 1,933 tests passed. The bright mouth seam visible on several existing models needs a separate review. Owner handles deployment.

## Feather dusters seated in the arch — 2026-12-31

AQ-196.1 seats both colonies in the actual terraced limestone. Each worm folds its radioles inside the tube before retreating. Current moves the free ends while the rim stays fixed. The two colonies share the supplied indexed surfaces and added poses.

Root verified [before](docs/asset-evidence/aq196-1/before.webp), [after](docs/asset-evidence/aq196-1/after.webp), [left](docs/asset-evidence/aq196-1/left.webp), [right](docs/asset-evidence/aq196-1/right.webp), [phone](docs/asset-evidence/aq196-1/phone.webp) and [retreat and recovery](docs/asset-evidence/aq196-1/retreat.webp). Both project sizes, all three rock meshes, production controls, build and 1,914 tests passed. Source models and WebGL are unchanged. Owner handles deployment.

## Rose anemone and clownfish contact — 2026-12-31

AQ-233 follows the existing tentacle roots into 457 curved, variably inflated tips. Daylight and actinic shading use each tip’s exposure. The current rolls each tip and clownfish contact tracks its displaced center. Only the WebGPU light field was rebaked. The authored files and WebGL are unchanged.

Root compared [before](docs/asset-evidence/rose-host-current/detail-before.webp) and [after](docs/asset-evidence/rose-host-current/detail-after.webp), [actinic](docs/asset-evidence/rose-host-current/actinic.webp), [the tank](docs/asset-evidence/rose-host-current/tank.webp), [the phone](docs/asset-evidence/rose-host-current/phone.webp) and [a natural clownfish visit](docs/asset-evidence/rose-host-current/host-visit.webp) at a fixed simulation step. Both project sizes, production checks, build, 1,910 tests and asset checks passed. The freshwater control matched byte for byte. The feather duster beside the host needs its own rock contact review. Owner handles deployment.

## Wrasse and tang displays, grouper cover — 2026-12-31

AQ-194 folds the fins along each skinned body contour. See the isolated [wrasse display cycle](docs/asset-evidence/aq194/wrasse-cycle.webp) and the sailfin tang [cruising](docs/asset-evidence/aq194/desjardins-sailfin-tang-cruise.webp) and [displaying](docs/asset-evidence/aq194/desjardins-sailfin-tang-display.webp). The grouper can choose a nearby shaded berth. It settled under the arch during the normal full-stock sunset run on [desktop](docs/asset-evidence/aq194/desktop-ledge.webp) and [phone](docs/asset-evidence/aq194/phone-ledge.webp). The phone image is rotated to match the tank.

Root verified native WebGPU Max, both ledges on Standard and Max geometry, contact and picking through the stroke, Pause, reduced motion, service links and WebGL controls. All 1,908 tests, typecheck, build, 32 manifest files and 27 clips passed. No deployment.

## Red Acan tissue and feeding — 2026-12-30

Root compared PR 193 with the [fold shading](docs/asset-evidence/aq70.11.16/detail-after.webp) merged in PR 197. AQ-70.11.16 now seats each head in the rock and keeps the feeding tips attached as the tissue rises. Compare the [earlier view](docs/asset-evidence/aq70.11.16/feeding/detail-before.webp), [resting colony](docs/asset-evidence/aq70.11.16/feeding/detail-after.webp) and [staged feeding response](docs/asset-evidence/aq70.11.16/feeding/feeding.webp).

Native WebGPU retained the draw, triangle and texture counts at both sizes. The freshwater control matched exactly. Root verified WebGPU and WebGL production controls, all five links, reduced motion, 1,892 tests, typecheck, build, asset checks and 27 clips. No deployment.

## Hammer crescents and torch pearls — 2026-12-30

AQ-70.11.15 uses the movement rings on the existing WebGPU strands to place the jade edge of each hammer and the small blue-green pearl of each torch. Warm columns carry filtered longitudinal markings. The thick hammer tips hide overlapping strands while the walls still transmit light. See the matched [before](docs/asset-evidence/aq70.11.15/detail-before.webp) and [after](docs/asset-evidence/aq70.11.15/detail-after.webp) views. The source assets, movement and WebGL path are unchanged.

Root reviewed daylight, sunset, actinic light and a later frame on native WebGPU. The two daylight review sizes retained their draw, triangle and texture counts. The freshwater frame matched exactly. Typecheck, 1,884 tests, 32 manifest files, 27 clips, build and production controls passed. Continue with the red Acan tissue comparison. No deployment.

## Zoanthid colony pigments — 2026-12-30

AQ-70.11.14 passed Root review. Each WebGPU colony uses the colors of its own mouths, discs and fringes. Scattered light reveals the thin lashes while keeping the wall patch at its previous brightness. Compare the [earlier close-up](docs/asset-evidence/aq70.11.14/detail-before.webp) and [revised close-up](docs/asset-evidence/aq70.11.14/detail-after.webp).

Root checked both viewports, the five links, Pause, Settings, Max, Medium, Standard and alternate lighting. WebGL controls passed and the freshwater frame matched exactly. Typecheck, 1,882 tests, build, asset checks and 27 clip checks passed. This review includes the separate chalice work from PR 186. No deployment.

## Lagoon chalice tissue and supports — 2026-12-29

AQ-70.11.13 passed Root review. The three WebGPU chalice plates now carry larger orange oral discs, teal lobes and a pale growth margin. Two protruding supports are seated on the mounted copy. The supplied mesh, maps and WebGL path are unchanged. Root verified both review sizes. Typecheck, production build, asset and clip checks, 1,830 tests and diff check passed.

Matched WebGPU comparisons are in `docs/asset-evidence/aq70.11.13/`. This completes the in-flight reef pass on top of PRs 172, 173, 174, 176, 178 and 180. Review in base order before merging. No deployment.

## Turbinaria scroll polyps — 2026-12-29

AQ-70.11.12 passed Root review. The WebGPU scroll keeps the original six whorls and puts small, individually lobed yellow cups on tapered shoulders above the amber and olive tissue. Root verified both review sizes. Typecheck, production build, asset and clip checks, 1,829 tests and diff check passed.

Matched WebGPU comparisons are in `docs/asset-evidence/aq70.11.12/`. Next compare the lagoon chalice with living Echinophyllia. No deployment.

## Montipora shelf margins — 2026-12-29

AQ-70.11.11 passed Root review. Each WebGPU fan has a thin ivory band on the actual bevel above warm, fine-grained tissue. Root compared the reference with four iterations. The assembly test checks both UV charts on all four shelves. Typecheck, build, asset checks, 1,829 tests and production controls passed.

Matched WebGPU comparisons are in `docs/asset-evidence/aq70.11.11/`. Continue with yellow scroll polyps and the surface of the chalice. No deployment.

## Growing Acropora tips — 2026-12-29

AQ-224 passed Root review. The reef uses individual growing ends, shaded mature branches and distinct cup lips and mouths on WebGPU. Root compared staghorn and table Acropora photographs with both review sizes and close-ups. All 1,828 tests passed alongside asset checks, typecheck, build and production controls on WebGPU and WebGL.

Matched WebGPU comparisons are in `docs/asset-evidence/aq224/`. Continue with the layered plate and scroll corals. No deployment.

## Aragonite bed and rubble contact — 2026-12-29

AQ-223 passed Root review. The same generated grain field now reaches the front cross-section. A contact map follows the actual reef debris and shell instances. The standard crop measured 46.14 and 47.02 cycles per 1,000 px at two wave phases. Mean saturation was 0.066 on the open foreground. Max, Standard, reduced motion, WebGL fallback, the separate freshwater frame, asset checks, typecheck, build and all 1,828 tests were verified.

Matched WebGPU comparisons are in `docs/asset-evidence/aq223/`. Continue with the branch tips and polyp detail of the Acropora colonies. No deployment.

## Reef limestone and coralline growth — 2026-12-29

AQ-222 passed Root review. The WebGPU reef keeps its authored stone, normal, roughness and relief maps. Daylight saturation in the two rock samples fell from 0.648 and 0.692 to 0.170 and 0.266. Root checked the two sizes, Standard and Max, sunset, actinic, the contact camera and a later wave phase. The separate Rio Negro frame matched the baseline. The build, typecheck, asset checks and all 1,826 tests passed.

Matched WebGPU comparisons are in `docs/asset-evidence/aq222/`. Review the foreground substrate and contact under loose fragments next. No deployment.

## Light behind the reef arch — 2026-12-29

AQ-221 passed Root review. The reef back pane now receives light from the three LED banks and the sand. The daylight patch inside the arch rose from 0.070 to 0.245 in display luma with the same camera and exposure. Root checked Max at both sizes, Standard, WebGL, Pause and Resume, five links and the separate Rio Negro render. Typecheck, build, asset and animation checks and all 1,825 tests passed on the updated main base.

Matched WebGPU comparisons are in `docs/asset-evidence/aq221/`. Continue the reef comparison with live rock and substrate. No deployment.

## Breathing, feeding and moving light — 2026-12-28

AQ-193 reuses the WebGPU wave field from [PR 148](https://github.com/ryantrappy/aquarium-homepage/pull/148). Fish flank highlights fade with depth and after dusk. A feeding strike lowers the jaw while independent gill movement continues at rest. WebGL keeps its existing fish shading.

Root verified the 17-swimmer clearance report, all 11 authored face rigs, the production overview and Follow-Cam at 1440×900 and 402×874. All 1,738 tests, 23 clip checks, typecheck and build passed. See [the review captures](docs/asset-evidence/aq193/). PRs 146, 148 and 149 have merged. Use Backlog for the remaining tasks. The owner handles deployment.

## Inspect a species before assigning it — 2026-12-27

AQ-209 uses the model registry in [PR 146](https://github.com/ryantrappy/aquarium-homepage/pull/146) for a turntable in Settings. Each option retains its thumbnail. The selected fish can be turned with a drag or the arrow buttons. Reduced motion starts with the still image. See the [phone preview](docs/asset-evidence/aq209/clownfish.jpg) and the [grouper advisory](docs/asset-evidence/aq209/firefish-advisory.jpg).

Root loaded all 23 species, verified recovery after invalid model data, and checked teardown while loading, manual controls and the advisory at 1440×900 and 402×874. All 1,717 tests, typecheck and build passed. [PR 148](https://github.com/ryantrappy/aquarium-homepage/pull/148) separately covers the water response to food and the powerhead. The fish lighting, behavior and performance work remains in progress. Deployment stays with the owner.

## First paint and the model registry — 2026-12-27

AQ-190 shares the runtime fish URLs in `src/rendering/scene/fish-models.ts` with the animation verifier and build-time size check. The first three distinct species load in order while they fit. Standard and Medium WebGL now start the public demo with 2,216,540 bytes of fish instead of 3,849,956. Under a delayed request, the blue tang keeps its preview and link until its single download completes. See [the measured budget](docs/photorealism-budgets.md#2-download-budgets).

Root verified the delayed GLB at 402×874 and 1440×900 and checked the Max and WebGPU controls. All 1,702 tests, 23 animation checks, typecheck and production build passed. PRs 140 and 142 merged. The original clownfish and sailfin are active on both renderers. AQ-193, AQ-199 and AQ-209 are under separate review. Keep model authoring with Gemini and deployment with the owner.

## Coral preview and model ownership — 2026-12-27

AQ-188 keeps the specimen, camera pose and controls alive between split and turntable views. It fits both layouts at 402×874, reports the measured 15,902 vertices and 30,720 triangles, and releases decoded maps on exit or failure. Compare [the old phone view](docs/asset-evidence/aq188/coral-phone-before.png) with [the corrected preview](docs/asset-evidence/aq188/coral-phone-after.png).

Root verified one GLB request across switches, cleanup of late responses, working retry after texture loss and independent live tank controls at 402×874 and 1440×900. All 1,519 tests, typecheck and the production build passed. PR 129 merged at 4983670. No deployment.

## Private session changes — 2026-12-26

AQ-187 follows the audit merged in [PR 125](https://github.com/ryantrappy/aquarium-homepage/pull/125). The aquarium waits for a valid session before loading saved links. An access denial clears private editing and equipment data and returns to the demo. See [session expiry](docs/external-sharing.md#how-it-works).

Root checked session changes, signed-out, read-only and private use, revisioned saves and coral preview access at 1440×900 and 402×874. The full demo passed on WebGPU and WebGL. All 1,515 tests, typecheck, build and the asset checks passed.

## Original clownfish and sailfin on both renderers — 2026-12-27

[PR 142](https://github.com/ryantrappy/aquarium-homepage/pull/142) contains AQ-189. It integrates the original eleven-joint models in [PR 138](https://github.com/ryantrappy/aquarium-homepage/pull/138) with the quartet and garden eel at `47fc667`. The owner approved both models for WebGL as well as WebGPU. This supersedes earlier instructions to keep either testing copy in the runtime. The clownfish now has a deeper orange with neutral white bars. Compare [WebGPU](docs/asset-evidence/aq189/clownfish-webgpu.jpg) and [WebGL](docs/asset-evidence/aq189/clownfish-webgl.jpg). Both species use their authored fin pivots. The sailfin retains the roughness map shared by its eye and skin.

Root verified both links, field guides, Pause and Resume in the 23-inhabitant demo at 402×874 and 1440×900 on both renderers. All 1,681 tests, 23 animation checks, typecheck and production build passed. The production output contains each original once and no downloaded study GLBs. [Current movement measurements](docs/asset-evidence/aq189/runtime-fish-envelopes.json) cover the 17 swimmers. The tested clip approach to the anemone clears, while the conservative combined flex and turn envelope remains blocked. Refresh the measurements with `AQ58_ENVELOPE_REPORT="$PWD/docs/asset-evidence/aq189/runtime-fish-envelopes.json" npx vitest run src/rendering/scene/runtime-fish-envelope.test.ts` when the rigs change. AQ-190 tracks the public demo's WebGL startup overrun.

## Shared background fish loads — 2026-12-26

AQ-186 keeps a single model request per species across service edits. When the royal gramma was still decoding, adding another fish previously downloaded it twice. The gramma now decodes three images once and the next fish can finish immediately.

Root verified this on Chrome WebGPU and WebGL at 1440×900 and 402×874. The combined branch includes the cleaner from main and the rear powerhead. Both responded to Pause in isolated production fixtures. Build, typecheck and all 1,501 tests passed.

## Model validation and recovery — 2026-12-26

AQ-185 rejects missing declared textures and malformed vertex data before caching a model. Failed upgrades use the Standard reef. A missing fish retains its linked preview. The original cold-start artifact did not recur, so its exact cause is still unknown.

Root forced texture and geometry failures, then verified healthy 22-inhabitant loads at 1440×900 and 402×874 on WebGPU (Standard, Medium and Max) and WebGL (Max). All 1,489 tests, typecheck and build passed.

## Keyboard and touch controls — 2026-12-26

AQ-184 opens Settings at its title and keeps the Close button in view. Edit still focuses the name field. The demo controls now take focus and dismiss when the user leaves them. Enter and Space inspect a display-only fish, while service links keep native navigation.

Root tested private and demo controls in production WebGPU at 1440×900 and 402×874. Typecheck, build and all 1,477 tests passed.

## WebGPU scale reflections — 2026-12-26

AQ-183 retains the difference between glossy eyes and textured skin on 12 species. See [broadside and turning views](docs/asset-evidence/aq183/webgpu-fish-reflections.jpg). The other five swimmers retain their custom shading. This change leaves the GLBs and WebGL renderer untouched.

Root verified the production WebGPU Max demo at 1440×900 and 402×874. All 1,473 tests, typecheck and build passed.

## Pectoral fin alignment — 2026-12-26

AQ-167 uses the shoulder joints and membrane spans of all 15 two-part swimmers. Ten of those fish now keep their fins outside their bodies on the recovery stroke. Compare the [matched WebGPU close-ups](docs/asset-evidence/aq167/webgpu-pectoral-strokes.jpg). The project models and WebGL animation are unchanged.

Root verified both fin edges through steering, the 22-inhabitant demo, Pause, Resume, service activation and Reset view at 1440×900 and 402×874 on Chrome WebGPU and WebGL. The production build, typecheck and 1,460 tests passed.

## Private disk readings — 2026-12-26

AQ-166 applies the same private access rule to all three types of [equipment](docs/external-sharing.md). The demo no longer polls or displays the disk reservoir. Root checked private and signed-out sessions in production WebGPU at 1440×900 and 402×874, plus a read-only session on the laptop. All 1,439 tests, typecheck and build passed.

## Rear powerhead with built-in readout — 2026-12-25

AQ-165 moves the AQ-164 [network pump](docs/network-traffic-source.md) to the rear glass in WebGPU. Its outlet points left. The motor housing shows incoming traffic in cyan and outgoing traffic in amber. Hover or tap to brighten the display. The rounded intake basket and magnetic mount draw on the [Tunze Nanostream](https://tunze.com/Turbelle-nanostream-6025/6025.000) and [EcoTech VorTech installation guide](https://ecotechmarine.com/wp-content/uploads/2017/09/MP40_QD_QSG.pdf). The geometry is original.

Root checked Chrome WebGPU Max at 1440×900 and 402×874 using local traffic fixtures, including hover and touch inspection, zoom, Pause, reduced motion, stale and unavailable readings, Hidden and the unchanged WebGL fallback. All 1,435 tests, typecheck and the production build passed.

## Sailfin orientation on mobile — 2026-12-23

[PR 123](https://github.com/ryantrappy/aquarium-homepage/pull/123) rotates the whole aquarium for portrait phones (AQ-159). AQ-161 keeps the sailfin within its usual pitch limits when it turns at the glass or follows food. Compare the [portrait capture](docs/asset-evidence/aq159/webgpu-max-mobile-402x874-rotated.jpg) and [the same frame held upright](docs/asset-evidence/aq159/webgpu-max-mobile-402x874-upright.jpg). Root checked the production WebGPU build at 402×874 and 1440×900. All 1,426 tests passed.

## WebGPU fin review — 2026-12-23

AQ-160 aligns the WebGPU pectoral ray origins with both authored joints on the two tangs, royal gramma and Banggai cardinalfish. Compare matched views in `docs/asset-evidence/aq72/{fins,more}.jpg`. The AQ-157 head profile and WebGL are unchanged.

## Blue tang profile — 2026-12-23

Root accepted the WebGPU blue tang in [PR 118](https://github.com/ryantrappy/aquarium-homepage/pull/118) for AQ-157. The [matched views](docs/asset-evidence/aq70-9/blue-tang-profile-comparison.jpg) show the sloped forehead and narrower snout. The new geometry test rejects the rounded PR 113 mesh. The WebGL model is unchanged. All 1,398 tests passed, along with typecheck, build, asset checks and the production swim, link and Pause checks on both renderers.

## Aquarium PR review — 2026-12-22

PRs [115](https://github.com/ryantrappy/aquarium-homepage/pull/115), [113](https://github.com/ryantrappy/aquarium-homepage/pull/113) and [114](https://github.com/ryantrappy/aquarium-homepage/pull/114) merged through `e5d5bf7`. WebGPU uses the new tang, gramma and cardinalfish models. WebGL retains the previous meshes. The separate clownfish review on [112](https://github.com/ryantrappy/aquarium-homepage/pull/112) identified a noncommercial study model in the WebGL fallback.

[PR 116](https://github.com/ryantrappy/aquarium-homepage/pull/116) adds the [network pump](docs/network-traffic-source.md). Root verified its timeout recovery, source selection, reduced motion, pause and equipment placement using local fixtures. AQ-17.2 keeps fish clicks behind the inspection controls. All five fish links and Reset view worked with a forced overlap on both renderers. The integrated build passed 1,386 tests and the Feed control, F shortcut and upper-water clicks worked in WebGPU and WebGL. Leave deployment to the user.

## WebGPU reef shadows — 2026-12-20

AQ-153 keeps the Standard reef shadow visible as [adaptive quality](docs/rendering.md#runtime-lod-lazy-loading-and-adaptive-quality-aq-76) changes. Low refreshes the map every sixth rendered frame. The controlled Chrome Metal run at 1440 × 900 and 2× crossed High → Balanced → Low → Balanced → High with one scene draw and zero new render pipelines on each change. Root checked the arch shadow, Pause, resume and Settings on a local production build with 14 configured fish, including the grouper. Max stayed at 2× and the WebGL fallback retained its own shadow policy. All 1,346 tests, typecheck and build passed. Sustained frame rate remains a separate performance goal.

## Flagtail grouper review — 2026-12-20

[PR 109](https://github.com/ryantrappy/aquarium-homepage/pull/109) contains the reviewed AQ-152 work on `feat/photorealistic-flagtail-grouper`. Compare the [Max WebGPU close-up](docs/asset-evidence/aq152/flagtail-grouper.jpg) and [five-fish view](docs/asset-evidence/aq152/reef.jpg). Review [patrol and turn](docs/asset-evidence/aq152/swim.webp) and the [royal gramma hunt](docs/asset-evidence/aq152/hunt.webp) in real time. The [quarter-speed GIF](docs/asset-evidence/aq152/strike.gif) shows the same staged encounter from tail preload to braking. The simulation drives both fish. The picker now shows the same rounded tail as the model. Root checked the arc across both Blender actions and verified 1,345 tests, typecheck, production build, asset checks and Max WebGPU motion on Apple Metal at 1440 × 900 and 2×. Predation remains opt-in. WebGL retains the AQ-151 mesh. The [asset notes](src/rendering/proof/ASSET_NOTICES.md#flagtail-grouper-and-predation--aq-151-and-aq-152) link the packed source and builder. Leave deployment to the user.

## Reef Fresh coral and clownfish review — 2026-12-16

[PR 89](https://github.com/ryantrappy/aquarium-homepage/pull/89) merged at `ddd1a9c`. Continue the follow-up on `codex/coral-flow-host`. AQ-82.1 restores access beneath the tilted gold scroll. The [host review](docs/asset-evidence/reef-coral-tissue-20261216/README.md#clownfish-access) records the 45-second production runs on Max and Standard. Keep the WebGPU motion review at 1440 × 900 CSS pixels and 2×, preserve the WebGL fallback and leave deployment to the user. AQ-70.11.9 gives the torch, hammer and rose host individual movement. The [animated comparison and measurements](docs/asset-evidence/reef-coral-tissue-20261216/README.md#individual-tentacle-movement) cover both tiers. Finish AQ-70.11.8 with matched visual and performance comparisons.

## WebGPU waterline review — 2026-12-15

PRs 71 and 70 are in main at `ad8b6ec`. AQ-150 offers an independent alternative to PR 72. Compare the [Max and Standard renders](docs/asset-evidence/aq150/README.md) before selecting one water treatment. Root checked 1,217 tests, typecheck, production build, native WebGPU motion and WebGL fallback. Visual selection remains with the user.

## WebGPU fish and coral motion — 2026-12-14

This historical checkpoint used [PR 69](https://github.com/ryantrappy/aquarium-homepage/pull/69). Keep new appearance work on native WebGPU. Start at Max, 1440 × 900 and 2×. Preserve the WebGL fallback and commit and push each verified feature. Leave deployment to the user.

The [tang captures](docs/fish-assets.md) cover the blue tang pectoral stroke, yellow tang web and gill cover. [Yellow tang swimming](docs/fish-behavior-design.md) covers the speed and escape response. The [hammer and torch review](docs/asset-evidence/reef-hammer-20261214/README.md) tracks the tissue change at `d89e992`, the fixed-camera clock repair at `30a710e` and the shared current in AQ-70.11.2. Use a stationary camera when checking motion. A moving fish or surface can conceal a frozen colony.

Root verified 1,210 tests across 97 files, typecheck, production build and native pause, resume, reduced motion, zoom and dialogs. The broader species realism work remains open. Use linked Backlog tasks for scope. No Blender or deployment changes in this pass.

## WebGPU reef lighting — 2026-12-13

PR 68 merged at `8f31812`. [Draft PR 69](https://github.com/ryantrappy/aquarium-homepage/pull/69) starts from that merge. **Target WebGPU for new visual work.** The user's devices support it. Keep the WebGL fallback operational and leave its appearance alone unless requested. The initial AQ-70.6.1 commit tuned both paths. AQ-70.6.2 restores the WebGL baseline and isolates the final lighting, overhead shafts and moving LED reflections in WebGPU.

Start with `/?reefQuality=max` on localhost, confirm `data-renderer="webgpu"` and review the [matched lighting captures and fallback checks](docs/asset-evidence/reef-led-20261213/README.md). All 1,200 tests, typecheck and production build passed. No Blender edits or deployment. The [earlier rendering measurements](docs/asset-evidence/reef-webgpu-20261213/README.md) remain historical. Sustained 60 fps on a native M3 Air remains open.

## Full-resolution WebGL performance — 2026-12-13

AQ-146 through AQ-148 on [draft PR 67](https://github.com/ryantrappy/aquarium-homepage/pull/67) start at merged main `3f0978d`. Max at 2× now filters edges and adds light shafts together at full resolution. The other quality paths retain hardware antialiasing. See the [measurements and runtime checks](docs/asset-evidence/reef-webgl-20261213/README.md) and [matched detail](docs/asset-evidence/reef-webgl-20261213/comparison.png).

In local Chrome on M4, mean frame interval fell from 36.76 to 24.91 ms and p95 from 50.0 to 33.4 ms. All 1,192 tests, typecheck, build and browser checks passed, including a forced copy failure. The 16.7 ms target and native M3 Air verification remain open. No Blender edits or deployment.

## Fish fins and hammer coral — 2026-12-13

AQ-142 through AQ-145 on [merged PR 66](https://github.com/ryantrappy/aquarium-homepage/pull/66) confirm the shared preview fix on the wrasse, flame angelfish and lyretail. The clownfish and cardinalfish have separate runtime pectoral strokes. Hammer tissue now has translucent margins and sways together. Review [the comparisons](docs/asset-evidence/reef-realism-20261213/README.md#three-more-fish-through-turns--aq-142) and [the current Max scene](docs/asset-evidence/reef-realism-20261213/reef.png).

All 1,186 tests, typecheck, the production build and local controls passed. The Max 2× frame median remains 33.3 ms. The performance target and native M3 Air review are still open. No changes to Blender sources or deployment.

## Fish turn follow-up — 2026-12-13

AQ-140 and AQ-141 on [PR 66](https://github.com/ryantrappy/aquarium-homepage/pull/66) restore the original 3D fish width after lazy loading. Review the [burrow and host comparisons](docs/asset-evidence/reef-realism-20261213/README.md#goby-turning-through-the-burrow-view--aq-140) using the live controller. The frozen camera restages loaded models and bypasses the preview transition. All 1,181 tests, typecheck, build and production controls passed. The supplied meshes remain unchanged.

## Photo review — 2026-12-13

[Draft PR 66](https://github.com/ryantrappy/aquarium-homepage/pull/66) starts from the merge of PR 65 on `main` at `61cd32e`. AQ-134 through AQ-139 cover fish materials, the hammer coral, Acropora, torch movement, swim poses and zoanthids in that order. See [matched Max and Standard views and verification](docs/asset-evidence/reef-realism-20261213/README.md). The changes run on assembled copies. The original Blender files and backups remain intact.

The final local build passed typecheck, 1,179 tests and live controls. The revised Max overview skips 651,643 triangles. The local M4 median frame interval of 33.3 ms remains above budget. Continue performance work under AQ-70.3 and AQ-76. Rebuild both visibility files after changing reef geometry. Leave deployment to the user.

## Reef realism branch — 2026-12-12

`codex/reef-realism` builds on `perf/reef-rendering` at `e1d761b`. AQ-125 through AQ-131 cover baked reef visibility, porous limestone, tentacles, layered colonies, water lighting, fish scale and the final brown live rock palette. See the [matched review and reproduction steps](docs/asset-evidence/reef-realism-20261212/README.md) before judging the color or changing geometry. Regenerate the visibility grid and overview masks after assembly changes. Blender sources remain unchanged.

AQ-132 [profiled Max and removed hidden faces from the default wide draw](docs/asset-evidence/reef-realism-20261212/README.md#max-overview-performance). On the 24 GB M4 at 1440 × 900 and 2×, the main pass submits 666,037 fewer triangles. The mean fell from 41.1 to 38.0 ms and the median stayed at 33.4 ms. All 1,161 tests, typecheck, production build and the Max and Standard image comparisons passed. Continue AQ-70.3 and AQ-76 with animated coral cost and native M3 Air measurement. Keep deployment with the user.

AQ-133 reconciled [PR 65](https://github.com/ryantrappy/aquarium-homepage/pull/65) with `main` at `c4a9530`. Keep the active Reef Fresh sources. Four [archival Blender copies](docs/asset-evidence/reef-realism-20261212/README.md#blender-backups) have the suffix `_bak.blend`. The current measurements include the tighter clip bounds from main. The merged branch passed all 1,169 tests, typecheck, production build and matched laptop views.

## Performance branch — 2026-12-12

The visual checkpoint is `a4c9319` on `fresh_reef_visuals_v2`. Performance work starts on `perf/reef-rendering`. AQ-124 [reuses rigid reef depth](docs/asset-evidence/aq124/README.md) at a settled camera. The matched images agree byte for byte at both review sizes. Max submits 1,329,078 fewer triangles on repeat frames. Paired production medians were essentially unchanged on the 24 GB M4.

Continue AQ-70.3 and AQ-76 by measuring the main pass, shadow and reflection costs independently. Preserve full Retina resolution for Max and keep the current visual checkpoint available. Native M3 Air testing remains open.

## Max showcase priority — 2026-12-12

AQ-123 sets a provisional Max allowance of 1 GiB of GLBs and 3 GiB of decoded model textures. Review Max artwork first and derive smaller deliveries afterwards. [Measured Max](docs/asset-evidence/aq123/README.md) loads 341.29 MiB. The fixed presets no longer resize repeatedly under sustained load. Typecheck, production build and all 1,139 tests passed.

Continue AQ-70.3 and AQ-76 with the cost of drawing the full-detail reef. The production Max median was 116.6 ms at 2× in headless Chrome on a 24 GB M4. The 24 GB M3 Air and upper memory envelope remain unverified.

## Coral expansion — 2026-12-12

AQ-122 adds [four standalone Blender colonies](docs/asset-evidence/aq122/README.md) to the active reef. All 23 mounts preserve the arch. Standard and Medium share 1536 × 768 derivatives while Max uses the synced 4096 × 2048 maps. Each source reopened with both images packed. The five-service Standard scene loads 41,588,816 GLB bytes.

## Reef reference review and backlog — 2026-12-11

[Matched captures](docs/asset-evidence/aq70-13/reference-20261211/README.md) cover the reef-fresh arch, 19 colonies, surface, lighting, Blue Tang, four sand residents and native service links. The reset view and full-scene camera now agree. The left peak remains lower than the guide. The live reduced-motion startup favors a side profile. AQ-39, AQ-43, AQ-74, AQ-103 and AQ-109 passed Root review. AQ-59, AQ-110 and AQ-111 are archived. Retained foundation and support checks moved to AQ-70.13 for the current rock. The live queue has 22 To Do and 21 In Progress items.

Resume with AQ-76 and AQ-70.3. Both active runs dropped to low quality and both [fixed-quality measurements](docs/photorealism-budgets.md#full-scene-look-dev-measurements) missed the 16.7 ms frame target. Check dense coral draw cost and quality recovery before increasing the population. AQ-58 and AQ-87 still require animated clearance and occlusion evidence. The Yellow Tang still needs a multi-mesh movement bound.

## Blender review and Yellow Tang selection — 2026-12-11

AQ-119 retains the current Yellow Tang, reduces excessive scale relief and keeps translucent fins from casting solid shadows. Four lower fins have new continuous margins. AQ-120 extends the fin texture corrections to six more fish. All 12 sculpted species now sample the membrane texture across the entire pectoral fin. [Studio profiles and in-tank comparison](docs/asset-evidence/aq119/README.md) include the initial 88-file Blender inventory. The [swimming measurements](docs/asset-evidence/aq58/runtime-fish-envelopes.json) cover 15 fish. The multi-mesh Yellow Tang still needs its own movement bounds. The December 11 comparison above records the next full-tank review.

AQ-121 restores the packed Pocillopora source to the uncompressed colony format. The exported geometry and texture payloads match the existing override. The runtime coral is unchanged. All 1,131 tests pass with the fish and coral repairs.

## Asset delivery and adaptive quality — 2026-12-03

AQ-70.3 now verifies triangle topology and Basis delivery metadata for the strict manifest assets, plus the renderer’s response to sustained slow frames. A fresh 1440×900 run loaded 51.17 MiB of GLBs for the default 29 inhabitants against the 40 MiB budget. Resume with coverage for the custom asset manifests and delivery size. [Measurements and historical phone baseline](docs/photorealism-budgets.md#full-scene-look-dev-measurements)

## Codex delegation — 2026-12-03

Use `gpt-6.2-sol` with medium reasoning for Codex subagents. Backlog assigns new tasks to `@Sol` by default. Root reviews completed work. AQ-112 records the migration.

## Rock base review — 2026-12-02

AQ-70.13 now has a lower right island and darker recesses in both foundations with photographic surface detail. Root reviewed the default tank with 29 inhabitants and verified both affected mushroom mounts, clownfish access and the moray’s clearance. Further visual review can use the matched laptop frames to distinguish exposed rock shape from fish scale and material highlights. [Before and after](docs/asset-evidence/aq70-13/live-rock-base-20261202/README.md)

## Coral modeling restart — 2026-12-02

Seventeen colonies have now been revised or created and reviewed on the default reef. The latest twelve include the foreground Acan and brains, colonial polyps, hammer, two anemones, birdsnest, Xenia and a new Ricordea. The remaining visual gap in the wide view is the expanse of bright rock beneath the ledges. Resume with colony-to-rock transitions and whole-reef composition on AQ-70.13, then review frame time on AQ-70.11. [Modeling plan](docs/coral-blender-modeling-plan.md) · [Latest comparison](docs/asset-evidence/aq70-11/foreground-and-soft-corals-20261202/README.md)

## Backlog cleanup — 2026-12-01

Root reviewed the 66 tasks that were open at the start of the cleanup. The hybrid-lighting research (AQ-70.7) met its research criteria. A temporary Blender 5.2.3 GLB loaded with two UV sets and intact socket metadata in Three.js. The [research report](docs/baked-lighting-spike.md) recommends a pilot. The board cleanup moved that task and 70 previously Done tasks to `backlog/completed/`.

The user accepted the shipped display-only fish implementation. AQ-93 is completed after 74 focused tests passed. Direct reef zoom, the six-candidate promotion review, the splat bake experiment, and the separate blue tang and schooling tickets are retired. Fish inspection zoom remains available under AQ-100.

At that checkpoint the board had 30 To Do and 21 In Progress tasks. AQ-59 owned the remaining foundation and socket checks, AQ-70.13 owns the scene composition and focal rock, and AQ-58 and AQ-82 own clearance, occlusion and mounted habitat anchors. Coral motion, palette and performance review moved to AQ-70.11. Sand appearance and the matched performance comparison moved to AQ-70.12. The superseded tickets remain in `backlog/archive/tasks/`. The November 15 execution limit below applied to that earlier implementation request.

## Current composition after PR 60 — 2026-11-21

The merged default uses the earlier two islands and center arch following `92c72a2`. The modular layout and AQ-101 face-colony work remain available in the local development build at `/?reef=nsa` and on the modular review branch. The wide-default production check below applies to that review branch.

The default wide reef now also mounts five encrusting zoanthid mats on each of its two islands. Individual instance bounds reach the exact query and are contained by the fallback foundation boxes. The current 1440×900 overview and exact-asset cave, host and moray checks pass at their documented clearance sizes. [Wide reef face review](docs/asset-evidence/aq101/wide-face-colonies-20261121/).

## Caustic lighting — 2026-11-21

AQ-70.6 now uses one warped ridge network with a rotated intensity accent, depth filtering, and an illumination gate derived from shadowed direct diffuse. The current default scene's matched laptop comparison shows visible ridges on lit sand and a quieter floor under the rocks. Two settled frames matched after using Pause. Fixture and full optical acceptance remain open. [Laptop evidence](docs/asset-evidence/aq70-6/shadowed-caustics-laptop/).

AQ-71 raises the reef material's indirect light from 0.35 to 0.70 using the existing shared environment map. At the same 1440×900 pose, encoded screen luma increases on both rock faces and the left crest. Sampled sand, cave opening, blue tang and open water pixels match the baseline. [Lighting comparison](docs/asset-evidence/aq71/reef-fill-20261121/).

## Left torch seating — 2026-11-21

AQ-70.11 now seats the green flowing torch and gold torch lower and farther into their existing ledges. The matched laptop macros show the crowns and upper skeleton cups above the rock with less of each support stem exposed. The default left formation still spans approximately 80% of the viewport height by visual estimate. The broader crest silhouette and coral coverage across the large bare faces remain open. [Laptop comparison](docs/asset-evidence/aq70-11/torch-seating-20261121/).

The saved corymbose Acropora now broadens the left shoulder below the antler tip. The exact export fixture checks the stem-center seating, crown bounds and coral-envelope query. The native laptop shot retains the previous height. Branch lighting and full photographic acceptance remain open. [Crest comparison](docs/asset-evidence/aq70-11/left-crest-20261121/).

The left apron now has a green Lobophyllia below the orange Acanthastrea. The first trial contacted the cave clearance envelope. The accepted placement sits higher and away from the passage, and the exact reef retains its prior cave, host and front-water fixtures. [Apron comparison](docs/asset-evidence/aq70-11/left-apron-20261121/).

## Swept fish-body clearance — 2026-11-21

AQ-58 now bounds linear sweeps by endpoint travel and verifies rigid turns along the actual orientation arc. A source-pinned blue tang clip envelope still hits the left cave wall and clears a translating quarter-turn in front water. The renderer's turning overlay and shader deformation require a combined envelope before live routing uses these checks. [Collision evidence](docs/asset-evidence/aq58/3d-collision-review.md#translating-and-turning-bodies--2026-11-21).

The combined envelope review covers 15 of the 16 mapped swimmers. The current yellow tang uses multiple skinned meshes and needs a different analyzer scope. At runtime scale the blue tang's combined radius is 1.441 and the clownfish's is 0.519 aquarium units. The wide-left fixture cannot establish coral clearance for the respective front turn and host approach. Live planner integration remains pending. [Combined bounds](docs/asset-evidence/aq58/3d-collision-review.md#combined-clip-turning-and-flex-bounds--2026-11-21).

## Default wide modular reef — 2026-11-21

AQ-94 is Done. The compiled wide homepage loads seven saved NSA rock exports in one 3,956,104-byte shared-atlas GLB by default. The 1440×900 production review shows the taller left pinnacle, lower right island and measured through-arch with 13 mounted corals. The modular right ledge shelters the fixed moray with a clear exposed-head corridor. Narrow screens use the existing reef and load its foundations on demand when resizing from the wide view. Laptop production evidence is under `docs/asset-evidence/aq94/default-laptop-review/`.

The lower-left shelf now mounts the saved rose bubble-tip anemone. The modular scene derives its host anchor from the mounted crown. The exact-kit fixture verifies 40 seconds of resident movement at the current navigation radius and a straight clip-envelope approach to 0.24 m in front of the crown. Full animated clearance at the crown remains open. The laptop evidence is under `docs/asset-evidence/aq94/modular-clownfish-review/`.

The modular sand follows five contact footprints fitted to the rock bases, including separate arch piers. Sand height, contact shading, shell and rubble scatter, and benthic placement use the same footprints. Six smaller placements of the saved talus sit along the bases and clear the moray's head corridor. The grounding comparison is under `docs/asset-evidence/aq94/modular-substrate-review/`.

The modular scene publishes compatible habitat destinations after exact collision is ready. The full-kit test verifies 16 species/interaction pairs and a watchman goby's clear approach to the shared burrow entrance. The production review opens an inspect card by clicking a fish body and verifies Pause, Services and Settings. Whole-body clearance remains under AQ-58. Continue coral density, water optics, asset promotion and other active tasks within the existing scope.

## Modular coral cover — 2026-11-21

AQ-101 now adds ten instanced zoanthid mats to the wide reef's exposed pinnacle, buttress, arch and right ledge. The saved substrate and coral exports supply the geometry. Site checks sample the footprint against the actual authored face. Individual instance boxes join the exact collider, while fallback routing includes the mats in each foundation box. The 1440×900 view retains the tall silhouette and swim-through. Full photographic and animated-clearance acceptance remains open. [Evidence](docs/asset-evidence/aq101/modular-face-colonies/).

## Fish depth and surface shafts — 2026-11-20

AQ-87 applies species depth bands to general anchor destinations and held interaction targets. Actual laptop scene geometry supplies an in-band option for each authored compatible anchor group. The staged preview had 12 inhabitants and no band misses. The custom host-placement exception preserves the physical relationship with its anemone. Animated body clearance and all-depth picking remain open.

AQ-86 lengthens raymarched falloff and uses midpoint samples to remove a visible diagonal pattern. The laptop before/after showed clearer upper shafts with pixel-identical sampled lower arch and sand. Full temporal, haze, and frame-time acceptance remains open.

AQ-58 verifies a fixed capsule through the raised left cave and restores the runtime clip checker for 17 assets. Posed reach sampling found every starter extends beyond the current 0.04 scene query radius. A body-aware envelope and live routed validation remain pending.

## Reef faces and glass controls — 2026-11-20

AQ-101 adds shallow zoanthid mats seated against the actual raised foundations. Existing batch assets supply the colonies. The exact checkout passed 973 tests, typecheck and build. The working-tree laptop preview shows 12 inhabitants and includes concurrent sand and glass styling. Full visual and swimming-clearance acceptance remains open.

AQ-102 holds the current reflection phase through pause and reduced motion. The live laptop review produced identical consecutive frames in each stopped state, and a body click opened the Copperband butterflyfish inspect card. The enclosure appearance and end-to-end service navigation remain open.

## Coral asset review — 2026-11-20

AQ-70.11 commit `515e586` packages four supplied custom corals with their packed Blender sources, raw exports, generators and runtime manifests. The anchor hammer was scaled to 0.88 and moved 27 mm left and 15 mm back in island-local coordinates to clear the clownfish approach to its host. All five actual-geometry hosting cases pass. The 1440×900 DPR 1 working-tree preview displayed 12 inhabitants with no failed assets or browser warnings or errors. The screenshot includes concurrent sand and glass changes. Further close-up and variant review remains open under AQ-70.11.

AQ-59 records a preliminary review of the procedural porous rock study. Direct inspection found 30,720 triangles and embedded 1024px base color, normal and roughness maps. The study sidecar reports 15,360 polygons. It has a single rounded mesh and lacks mounting sockets. In-tank scale, support, placement and cave clearance still need review before promotion.

## Current user-requested execution scope — 2026-11-15

The user clarified that “complete the whole backlog” means complete only tasks already marked In Progress, and “do not start anything new” excludes To Do tasks and newly created tasks. The 18-task execution set at clarification is AQ-58, AQ-59, AQ-71, AQ-82, AQ-86, AQ-87, AQ-88, AQ-76, AQ-106, AQ-70.1, AQ-70.6, AQ-70.11, AQ-70.12, AQ-70.13, AQ-94, AQ-101, AQ-102, and AQ-103. Root review remains required; no acceptance criteria may be weakened to close a task. Preserve user/concurrent work, verify visually only at 1440×900, and do not deploy.

## AQ-106 completed — 2026-11-17

AQ-106 is Done after Root fix and live `1440×900` DPR 1 verification (evidence: `docs/asset-evidence/aq106/root-review-20261117/`).

- The supplied snowflake-moray GLB and PNG maps remain byte-for-byte unchanged (`SHA-256` `810e641d69159d4b97db42cc48e7392e1861381777984721368ed5d18a450d5d`, 1,294,560 B, 6,712 triangles) under the hash-scoped budget exception in `src/rendering/assets/budgets.ts`.
- Moved `SNOWFLAKE_MORAY_CAVE_CENTER_LOCAL` (`src/rendering/scene/moray-residence.ts`) and `rightIslandLocalBodyCenterMeters` (`src/rendering/assets/fish/manifest.json`) from `x: -0.04` to `x: 0.02` so the exposed head capsule clears `socket_brain_apron_03` across all 11 mounted right-island corals (`DEFAULT_RIGHT_ISLAND_MOUNTS`), rock collider, sand bed (`0.153 m` margin), and default camera ray.
- Guarded `pumpLazyLoads()` on `!loaded` and enqueued live `services` at `initialize()` completion in `src/rendering/scene/aquarium.ts` so services added or loaded asynchronously before scene initialization finishes are never dropped from the lazy-load queue.
- Updated `moray-residence.test.ts` and strengthened `reef-mesh-navigation.test.ts` to mount all 11 `DEFAULT_RIGHT_ISLAND_MOUNTS` via `GLTFLoader` + `assembleCoralsOnRockSockets`. Targeted suites (`moray-residence.test.ts`, `reef-mesh-navigation.test.ts`, `aquarium-lifecycle.test.ts`, `fish-scale.test.ts`, `budgets.test.ts`) pass 98/98 across 5 files; `npm run typecheck` (17 scripts) and `npm run build` pass.
- Live `1440×900` DPR 1 browser review on `http://127.0.0.1:3000/` confirmed `"Eel test"` (`snowflake-moray-eel`) renders inside the bottom-right cave with visible caption, live `crevice_idle` animation, working focus-zoom inspect card, Settings single-service enforcement, and 0 console warnings/errors.

## Current showcase scope — 2026-11-14

The user explicitly confirms **all 19 tasks already In Progress plus AQ-108** for the shareable showcase; all other unfinished tasks are future-version work. See [the fixed 20-task scope](docs/showcase-v1-finalization.md). This supersedes the older all-open-Backlog goal without weakening any acceptance criterion. Root final review is required for every completion.

The scope-confirmation baseline is merged `7c08b43`; preserve the current `v1-finalization` branch and concurrent work. PR49 and other recent PRs were merged externally. Root did not merge/deploy. Use rolling draft PR53 https://github.com/ryantrappy/aquarium-homepage/pull/53 and maintain its running contents. AQ108 is Done after Root review: source393c6c9,35focused tests/typecheck17scripts/build, Compose resolution and exact laptop fresh/add/edit/reload/reset evidence under docs/asset-evidence/aq108/root-review-20261114/. Existing saved configuration remains intact. The other17 scoped tasks remain open after AQ15/AQ107 final acceptance below; AQ103 has a fallback-initialization correction with73focused checks and pending optical-branch evidence. No more phone checks.

Root acceptance 2026-11-15: AQ15 is Done after actual hardware/current-source local UI review; evidence docs/asset-evidence/aq15/root-review-20261114/. Root80focused tests/typecheck17scripts/build pass. Front/package, side/Core0, hidden and reload selection verified; deployedAPI mismatch remains separate handoff context. Remaining17 of the fixed20 showcase tasks are open (AQ108, AQ15 and AQ107 complete). AQ107 original-recipe139×83 passed native normal/350pxclose/pose comparisons, exact actual-runtime/picking review,89integration checks/typecheck/build; evidence docs/asset-evidence/aq107/root-review-20261115/. External273583c committed mixed source/evidence while Root review was ongoing; preserve it without treating it as task acceptance. Concurrent AQ106 work is separately user-directed and must not be swept into these commits.

Root2026-11-15 AQ87 partial milestone: constrained spawn search includes the existing front-water cutoff, retaining every safety and visibility ranking. Default-five planner Z span0.7898→2.2418, nativefresh1440x900DPR1 fivebodies/linksvisible, 30focused/934fulltests pass in privatef03b551. Evidence docs/asset-evidence/aq87/front-cutoff-20261115/. FullAQ87 speciesbands/animatedbodyclearance remainopen. AQ103 finalmask/nativeoptics review accepted pending scoped completion record.

Earlier water/process/branch notes below are historical. Current checked-in renderer includes the static-reef radiance probe, phase-warped anisotropic water normals and directional key correction. Prior private proof/capture paths remain evidence of particular trials, not proof of current HEAD. Chromis diagnosis is durable, but the committed refinement script has not yet established an accepted refined runtime asset. Do not mistake externally committed partial work for Root acceptance.

## Current delivery override — 2026-11-14

PR48 was merged externally during native review. The current branch is `refinements`; preserve it and use shared draftPR49 https://github.com/ryantrappy/aquarium-homepage/pull/49. AQ89completionbac3d8e is committed/pushed there. Earlier PR48/process references below are historical. Root did not merge/deploy. AQ103 water surface is active priority; no more phone checks per user.

## Current water review — 2026-11-14

The first curvature-brightness trial was rejected: native laptop evidence shows repeated oval spots. Original production water source is restored. Private proof `cb88689` and the owned port-5215 server still serve that rejected trial until replaced; do not use them as current-source evidence. The agent is preparing phase-coherent, screen-filtered ripple normals and a refracted fixture ray for Root review, with the existing camera, waves and threshold preserved. The corrected finite continuous-field sampler includes all camera-vector components and sampled displaced height; it still finds no open Snell window in the baseline sample. No new acceptance or shader milestone yet. Rejected evidence is cataloged under `docs/asset-evidence/aq103/rejected-curvature-20261114/`.

## Latest Root checkpoint — user water-surface priority2026-11-14

- User stops phone checks; assume phone behavior, laptop1440x900 only going forward. This supersedes all earlier two-view testing policy. Requirements/scratch record the override.
- AQ89 Done after Root all5AC/2DoD review at e0def59;902tests/typecheck/build and native evidence docs/asset-evidence/aq89/native-e0def59/README.md. Raw transient/default-viewport observations preserved separately from accepted target evidence. Historical phone checks ended before user stop instruction. Ownedtab1298078142 already closed by interrupted-turn cleanup. Source e0def59 and AQ76partial1e1105e pushed to sharedPR48. Completion evidence/status commit follows immediately.
- AQ103 current priority: user says water surface regressed versus realistic guide. Current shader unchanged sincea5e64a2; Root/agent auditing frustum, distant slope damping and mostly-closed fixture transmission before correction. Preserve geometry/models/clock; no final art acceptance yet. AQ76 broader budgets remainopen. Queue65Done/67open after AQ89; full goal active/incomplete.
- Proof detachede0def59, onlyViteallowlistdirty; owneddev5215session42347 pins e0def59/disposablelocalhost config. Preserveuser3000/5210. No deployment/merge/Blender/model/originalconfig changes.

## Latest Root checkpoint — 2026-11-14 label/recovery source review

This section supersedes older process/source details. Full goal active/incomplete; AQ89 In Progress with all5AC/2DoD unchecked; AQ76 remains open. AQ76 milestone1e1105e is pushed; this scoped commit now carries the reviewed AQ89 source/evidence, followed by exact native review.

- Agents resumed successfully: stronger-model collision-layout implementation/review explicitly selected by Root; default Luna/high implemented pure adaptive recovery, while other agents audited actual asset support/provenance and measured current-pose projection cost. Root integrated/reviewed all sources. No model/Blender/asset edits.
- AQ89 candidate anchors measured captions to current posed mesh vertices (skin/morph/turn plus live shader-flex CPU counterpart), separately preserving native44px targets. Bounded32candidate solver checks all foreign service/ambient bodies and visible captions; impossible attached placements hide caption only.27helper cases pass; old helper fails24of27. Existing component/access tests remain. Exact native two-size acceptance still pending.
- Root rejected initial projection-only CPU cost ~27ms p50. Same11fish/53878vertices historical timing fixture: full-vertex matrix/flex/buffer optimizations reduce p50 to7.2/9.3ms laptop/phone; p959.7/10.9ms. Node desktop CPU-only, excluding DOM/GPU and not mobile/whole-frame budgets. All raw iterations retained under docs/asset-evidence/aq89/source-review-20261114/.
- AQ76 recovery permits healthy60Hz intervals via17.5ms EMA, distinct from unchanged16.7ms frame target,19ms slow EMA and22ms p95. Three fast/two slow windows, elapsed policy/exclusions and5s cooldown retained. First combined full run901pass/1stale13ms metadata failure retained; corrected metadata/test invariant now preserves reachability and recovery-versus-overload hysteresis, not recovery<frame-target.42focused policy/budget checks and final combined902tests/75files pass; typecheck16scripts/build pass. No fulltask/native budget acceptance.
- Current reviewed13source-file snapshot is hash-identical in original/proof, pins in source-review evidence. Task76 source/docs and task89 source/evidence will be separate scoped reviewed milestone commits/pushes to shared draftPR48. Existing docs audit commits a09ae53(AQ79) and b3fdf38(AQ70.13) already pushed; both tasks stay open with precise promotion/support prerequisites. Queue64Done/68open (50ToDo/18InProgress); CI/FPS-display excluded.
- Proof /tmp/aquarium-aq87-proof-8b2d7cc detached4df19de plus reviewed13files and infrastructureViteallowlist; owneddev5215PID46280 still has stale4df19deVITEpin. Verify ownership, snapshot own proof files, checkout shared source milestone and restart with accurate pin before native claims. Preserve user3000/5210. Prior AQ105 reviewtabs closed/media-metricsreset. Chrome4 retained. No deployment/merge/original config save.

## Latest Root checkpoint — 2026-11-14 AQ105 complete

This section supersedes older status/source/process details below. Full goal remains active/incomplete.

- AQ105 Done after Root all4criterion review at4df19dee01ccf4e95a49904bfa51eb3a71730ba4. Actual mounted crown targets and resident-only soft access retain rigid geometry/budgets. Loader-faithful correction reads measured shader margin independently of importer sphere slack, with conservative unmeasured fallback. No model/Blender edits.
- Exact native1440x900/402x874DPR1 shows same-host idle/swim bobbing, clear home points and finite varying8bone poses. Visible60rAF control windows: normal8of8transforms move, Pause/reduced0of8both sizes. Settled phone Pause PNG pair identical. Both Services/Settings8entries fit; actual clownfish link opens correct disposable localhost URL. Captured final warnings/errors0. Evidence/reproducible summary docs/asset-evidence/aq105/final-4df19de/README.md;395runtime inputs match original/proof.
-54focused and875tests/75files pass with1worker; typecheck16scripts/build pass. Earlier unchanged socket timeouts retained. These technical/native checks do not certify final art, physical scale, full animated body clearance or runtime budgets. Existing gates remain open; no other task closed.
- Shared draftPR48 https://github.com/ryantrappy/aquarium-homepage/pull/48, review branch.4df19de already pushed; scoped AQ105 completion evidence/status commit follows and must be pushed immediately with running contents. Queue132:64Done/68open (51ToDo/17InProgress); CI/FPS-display lanes excluded. No deployment/merge/original config save.
- Proof /tmp/aquarium-aq87-proof-8b2d7cc detached4df19de, only Vitefilesystem allowlist dirty. Owned dev5215 session93643 pins4df19de with disposable config /tmp/aquarium-aq104-root-config/reef-config.json. Verify PID/cwd/command before stopping. Preserve user3000/5210. Final reviewtab1298078134 and local popup closed, breakpoint removed, media/metrics reset. Chrome4 binding retained; stale Chrome3 handles remain invalid.
- Primary next visual work: supported left-front plate/zoa terraces against goal reference, preserving tall mass/Gemini assets. All existing12left/11right sockets used; new supports require current surface measurements. Broad modular rock library/atlas/tissue/physical/body gates remain open. Prior subagents report usage limits; independent Root work continues.

## Latest Root checkpoint — 2026-11-14 loader-faithful hosting correction

This section supersedes earlier source/process details. AQ105 remains In Progress; all four criteria are unchecked pending native verification of this correction. Full goal active/incomplete.

- The7842bd6 laptop short-probe stall suspicion was superseded by500normal live steps over29.48–37.80active seconds: same right-host idle/swim bobbing/peeks span0.3253X/0.06722Y/0.1676Zlegacyunits. Phone after resize genuinely fails: actual in-water host point returns blocked/coral-envelope. Raw traces, exact PNGs and controls in docs/asset-evidence/aq105/native-7842bd6/.
- Root reproduced phone failure by matching installed GLTFLoader.computeBounds. Its base sphere encloses the accessor box; subtracting raw vertex radius misclassified importer slack as shader displacement. The new loader-faithful fixture fails3cases before the fix. Correction reads assembly's measured maxMargin directly; geometry without a measurement retains conservative sphere bounds. Matrix-row padding, rigid rock, generic queries and budgets remain. No model/Blender/asset edits.
- Current four-file correction matches docs/asset-evidence/aq105/loader-margin-fix/source-pins.json and was adopted only after destination baseline and all asset hash checks.54focused checks and all875tests/75files pass; typecheck16scripts/build pass. Full suite uses1worker: a2worker run had three existing30000ms socket-report timeouts plus cleanup timeout; unchanged isolated6tests pass. All logs retained; no deadlines/assertions weakened, no runtime-budget claim.
- Concurrent docs-only6a2e3ea is preserved/pushed. This verified source/evidence milestone must be pushed to shared draft PR48 and its running list, then native review must pin the new commit. Source before this correction is7842bd6. No criteria/Done from technical checks alone.
- Proof /tmp/aquarium-aq87-proof-8b2d7cc at7842bd6 plus four reviewed files and Vite infrastructure allowlist. Owneddev5215PID15138 still has7842metadata; verify ownership, snapshot proof changes, checkout shared correction and restart with accurate VITEpin before native acceptance. Preserve user3000/5210, old5214/5212 remain stale.
- CUAChrome3 disconnected; fresh Chrome4 documentation read. All owned review tabs closed. Recovery used native Chrome UI to close only the known5215review group; saved group retained, no permanent group deletion, user tabs preserved. Use Chrome4 with a fresh owned tab for the next phase; stale old handles reported Debugger unattached. All temporary debug state ended with the closed tab. No deployment/merge/original configuration save. Queue still63Done/69open; primary reef art and full envelopes remain open.

## Latest Root checkpoint — 2026-11-14 AQ105 technical handoff

This section supersedes older source/process details. The full goal remains active/incomplete; AQ105 remains In Progress with all acceptance criteria unchecked until native review.

- Current milestone contains nine hash-reviewed source files for actual mounted-anemone hosting. Host points derive from transformed tentacle-crown vertices; only clownfish gets soft anemone access, while exact rock, unrelated coral and budgets remain. Resident neighbor boxes use measured vertices plus the full shader margin transformed with matrix-row bounds (safe under shear); generic/fallback queries retain historical sphere boxes. Continuous local interaction/turning and safe full-chord/home fallback avoid stationary contact. No model/Blender/source-asset edits.
- A complete incoming motion/spawn patch is preserved under docs/asset-evidence/aq105/. Forced anthias-right/front-only policies caused existing distribution failures (left9.63%; restoring only seeded sides left right16.76%), so final source keeps reviewed seeded sides/mostly-front depth mixture. Fore-reef spawn priority and transactional blocked-anchor route preservation are retained. New AABB/real-mesh crossing counterexamples fail before/pass after; existing thresholds unchanged.
- Current combined snapshot passes115focusedtests and all872tests/75files, typecheck16scripts and productionbuild. Two-layout60s real left-assembly tests include every mounted template, depth-frustum water bounds and the actual clownfish service ID, with safe approach, residence after30seconds and bobbing. Excludes other inhabitants/right reef/central arch/full animated body certification. Source hashes/raw failures/validation logs in docs/asset-evidence/aq105/README.md.
- Root hash-checked original concurrent files and every other destination before adopting the reviewed snapshot. User aq104 screenshots remain untracked. Original service configuration/assets untouched. Task104 remains Done for its reviewed scope, with follow-up route review recorded; no other task closed. Queue132:63Done/69open (51ToDo/18InProgress). CI/FPS-display lanes excluded.
- Shared draft PR48 remains the delivery target; this verified handoff commit must be pushed and added to its running contents. Native review must restart owned5215 with the new commit pin before claiming current evidence. Proof /tmp/aquarium-aq87-proof-8b2d7cc currently at private dc8fbac plus reviewed combined changes; Vite fsallowlist infrastructure dirty. Prior dev5215PID130 has stale604 metadata. Verify ownership, preserve user3000/5210 and other tabs. No deployment/merge/configuration save.

## Latest Root checkpoint — 2026-11-14 AQ104 complete

This section supersedes older source, status and process details below. The full goal remains active and incomplete.

- AQ104 is Done after Root criterion-by-criterion review at source604c8aa. Reviewed preserved school-station/fore-reef refinements plus minimal blocked-school fallback: after eight preferred-side attempts other safe sectors remain eligible. Valid schoolCenter AABB and real mesh counterexamples fail before/pass after; collision and planner budgets unchanged.
- Current mixed eight-species/eleven-inhabitant60s regression: all three sectors occupied100% of settled samples in both modes; AABB shares41.00/26.38/32.62%, mesh38.32/26.56/35.12%; no unsafe segments or missing-outer samples; all move and repeated runs match. Legacy world units/controlled two-box fixtures, not assembled-reef or articulated-body certification.
- Exact604c8aa validation:865tests/73files with2workers, typecheck16scripts and productionbuild pass. Native1440x900/402x874DPR1 ready11inhabitants/no failedassets/zero captured warnings-errors; normal bridge absent, moving transforms7of8/8of8 over12frames, Pause holds all8in bothviews. Resume, phone Settings and eight-entry Services modal work and fit. Durable final review/rawlogs/PNG/sidecars: docs/asset-evidence/aq104/current-604c8aa/README.md. Earlierf084 evidence is historical. Performance/art/physical-scale/body-envelope gates remain open.
- Shared rolling draft PR48 https://github.com/ryantrappy/aquarium-homepage/pull/48, branchreview. Source604c8aa already pushed; this task-finalization commit carries evidence/status/checkpoint and will be pushed immediately. No deployment/merge/model changes/original configuration saves. User's two untracked AQ104 screenshots preserved.
- Queue132tasks:63Done/52ToDo/17InProgress (69open). CI/FPS-display lanes explicitly excluded by user despite stale statuses. New AQ105 requests natural clownfish hosting; inspect Backlog criteria before implementation. No other task closed from this review.
- Root-owned proof /tmp/aquarium-aq87-proof-8b2d7cc detached604c8aa, infrastructure-only Vitefsallowlistdirty. Dev5215PID130 verifiedcwd/command, disposable localhost-URL config /tmp/aquarium-aq104-root-config/reef-config.json. Preserve user3000/5210; old original5214/5212 stale. Native tab closed/metricsreset; Chrome3 binding retained. No Blender edits; preserve user live scene and obey latest packed/save/export/sync/commit rule for any future model edits.
- Next primary visual work remains supported left-front plate/zoa terraces against goal visual without shrinking tall foundations; current12left/11right sockets occupied and runtime exports differ from canonical support pins, so new sites need current-surface measurement. Preserve Gemini assets; no competing visual modeling. Full modular library/atlas, physical scale, body clearance and art stay open. Subagent prior usage errors do not block independent Root work.

## Latest Root checkpoint — 2026-11-13 sustained-distribution review

This section supersedes older process, PR and count details. The full goal remains active and incomplete.

- Shared rolling draft PR48: https://github.com/ryantrappy/aquarium-homepage/pull/48, branch `review`. PR47 was externally merged. Root pushed852e9f3 (byte-identical goal-image alias), b4efd35 (AQ104 temporal regression/evidence), and785a572 (validation-log whitespace). No deployment or merge by Root.
- AQ104 exactf0844cf gets a mixed eight-species/eleven-inhabitant60-second regression, using default behavior and anthias schooling. Controlled two-box AABB and actual bounded mesh-query fixtures retain all three sectors in100%/98.04% of settled one-second samples, with no unsafe segments and deterministic replay. All fish accumulate movement; values are legacy scene units, not physical calibration. Reports/tests/fixtures: docs/asset-evidence/aq104/. This is not full assembled-reef or animated-envelope clearance.
- Exactf084 app plus the new regression passes861tests/72files with `npm test -- --maxWorkers=2`, typecheck including16script checks, and production build. Initial default72-worker run had only two existing5000ms packaging timeouts; no pre-existing deadlines/assertions changed. Both logs are retained.
- Exactf084 native DPR1 captures at1440x900 and402x874 are ready with11inhabitants/no failed assets/no captured warnings-errors. Phone has8named unoccluded links and all8Services entries. Ombi's conservative phone proxy rectangle extends0.618CSSpx beyond the right edge; do not claim every proxy rectangle is fully contained. These are frozen staging captures, not proof of sustained normal motion. No service URLs were opened; disposable config uses localhost URLs.
- Original checkout currently contains concurrent uncommitted `motion.ts`, `fish-spawn.ts`, and `motion.test.ts` refinements plus the pre-existing two `aq104-*-check.png` files. Root did not edit or stage those sources. AQ104 stays In Progress with unchecked criteria until the current candidate is reviewed; do not infer Done from old-source tests. Snapshot source hashes must be rechecked before adopting or committing it.
- The goal reference is actually tracked as `docs/more_realistic_reef_guide.png`;852e9f3 adds the hyphenated path required by AGENTS/reference docs with identical bytes and preserves the original. Root viewed the guide. No image/model/Blender edits were made.
- Subagents supplied bounded overview-frustum/source and primary-reef audits before hitting usage limits. The source frustum math matches the straight overview camera at both supported aspects; no full body certificate follows. Next major visual work remains a supported left-front mid-face coral terrace belt while preserving80% reef height. Current left/right have12/11 sockets, all used; old canonical support reports do not certify new sites on the current runtime exports. Route required model/site work through measured, source-pinned support and the current modeling tasks. No competing model agent or live Blender edit.
- Proof `/tmp/aquarium-aq87-proof-8b2d7cc` is detachedf0844cf, with infrastructure Vite allowlist plus Root regression/fixture additions. Owned dev5215 PID83388 serves that source with `/tmp/aquarium-aq104-root-config/reef-config.json`; verify process/cwd before stopping. Original user config remains untouched. Completed browser tab closed and viewport reset. Preserve user3000/5210 and live Blender. CI/FPS lanes remain explicitly excluded. Current queue:62Done,52ToDo,18InProgress; no task closed in this review.

## Latest Root checkpoint — 2026-11-13 eighty-percent mass and flowing torch

This section supersedes older source/count/process details. Full goal remains active and incomplete.

- Latest userpriority explicitly80%verticalreefMASS, notfewtalltips. f95d68c raisesfoundationY laptopL2/R3.1/phoneL2.8 withunchangedwidth; SPSuniformscales1.10/1.30/1.20L,1.45/1.40/1.40R. Dirtytrialstaticvertexprojections L82.49%/R77.63%/phone81.29%, rockalone71.11/66.51/73.81%; extentsnotpixelarea. Exactfinalsourceviews docs/asset-evidence/aq70-13/fill-80-20261113/ ready/noassetfailures/11inhabitants/8phonetargets>=44insideviewport/zero capturedwarnings-errors. Userheightrequest fulfilled asboundedcompositionrefinement; fulltask/reference/metric acceptance open. Keepthisheight fornextartpass.
- ExportedsocketsarechildrenofrockMesh. Rootresolvesroot-spaceposeafterrise/inverse-transposenormal; coralsstayuniform, offsets once. Actualmatrix/geometryfallback/nav andmountedhabitat anchorsfollow. Invalidrise/hierarchy failsbeforemutation. Phoneblue/yellow preferfrontwaterunderall existingclearance/bodyspacing/heightchecks so newmassdoesnothidethem. Newinstancerocktransforms only, no foundationnative/GLBedits orgeometryclones.
- Original reef-euphyllia-flowing-torch is savedpacked/exported/synced/used/committed in f95d68c:165curvedtentacles/5calyces/27870triangles/1,462,704B; nativevalid14462vertices/6packedimages. Explicitsoftcrown/rigidskeleton masks, physicaltransmission.12/IOR1.36/coat.12, distinctrigidpalette/fluor0/preservedskeletonshape/stand-offremoved. ActualGLTFLoader rolesarematerialuserdata, notchildmeshuserdata; binderfix andactual4-caseintegrationtest prove truesoftmotion/pause+rigidhold. Native/generator/raw/packagefreshness and$0originalprovenance committedtogether, suppliedcanonicalmodels preserved. Rootgate beforepromotion; all8archetypes/variants/tissuerubric/scale/support/clearance remainopen.
- Newphysicaltissue exposed9NaNopaqueHDRpixels contaminatingcoarsemips incontrolledtrial. FinalbakedPBR keepsstockbicubicwhenfinite, otherwise nearestfinitelowerlevel, transmissionstaysenabled. Globalfiniteoutputguard experiment rejected/removed; no change tocaustics.ts. LegacyHDRsingularitiesnotclaimedfixed. Whole-colonymacrosbothsizes/support/budgets remainopen. Evidence docs/asset-evidence/aq70-11/flowing-torch-20261113/. Exactisolated845tests/71files/typecheck16scripts/buildpass;35installer/6legacyartifact/4torch/75layout-meshnav-spawn focusedchecks pass. NoCI/FPSlane reopened.
- Proof /tmp/aquarium-aq87-proof-8b2d7cc detachedf95d68c, onlyinfraViteconfigdirty; dev5215pinsf95d68c. VerifyPID/cwd beforestop; original5214/5212stale, preserveuser3000/5210. Finalreviewtabclosed/metricsreset; olderstale1298077987remains. BackgroundRootBlenderonly/liveuserdocumentuntouched; allnewmodelscommitted/used. No deployment. Lunaidle. Next reference-artpriority populateexposedmidrockfaces withcoral/porosity/ledges andremainingcoralvariants/tissue; avoidshrinkingreef ormoretinycrestheightloops.

## Latest Root checkpoint — 2026-11-13 bushy branching right coral

This section supersedes older source/count/process details. Full goal remains active and incomplete.

- c52b969 saves/exports/syncs/uses original reef-acropora-corymbose only at rightcrest05, preserving scale2.15/yaw/socket/base.112tips/109runtimecups/25725triangles; high435218triangles/2170cups.3packed512PBRmaps, rawR0/Gtip/Bphase/Acontact; separateAOdiskbake. Native/export/package/generator/registry committedtogether. Warmrose explicitgradedbakedPBR, no blanketemission; legacyrightscattermode/palette preserved. Antler/suppliedcanonicalmodels/arch unchanged. Root pre-promotionneutral/laptopartgate hashes intrial/approval.json; trialcommitf4d4 identifiesdirtyBASE only. Phonecompatibilitydoesnotartreviewnewrightcolony (singleleftisland).
- Firstsparseforks, blackatlasgutters and darkgreenruntimepalette rejected. Final smartUVmargin0.003 +EXTEND+materialsafeinitializedtexels/use_clearfalse: read-onlysavednative validmeshes/3packedmaps/zeroUVdegenerates/zero blacknearesttexeltrianglecentroids. Package2,284,116B. NoexhaustiveGPUfilter/manifold/scale/speciescertificate. Sourceoriginalgeometry+proceduralmaps$0.
- Exact isolatedc52b969:821tests/70files, typecheck16scripts/buildpass;6actualartifact/42assembly-meshnav checks pass. Native2sizes ready/noassetfailures/11inhabitants/8phonetargets>=44insideviewport/zero capturedwarnings-errors; docs/asset-evidence/aq70-11/corymbose-20261113/. Finalreviewtabclosed/metricsreset, olderstale1298077987 remains. AQ70.11allACs remainopen for all8archetypes/twovariants/rubric/dedicatedrightmacrosbothsizes/scale/clearance/budgets. Nextmajorvisualpriority remainingLPS/softcorals, not moretinySPSplacement/closureaudits. CI/FPSdisplayexcluded.
- Luna next-source audit (Root checked defaultmount mapping): left cottonswab LPS is canonical coral-euphyllia-torch atsocket_lps_mid_01 scale1.28, soft Euphyllia_Polyp_Crown +rigid Euphyllia_Skeleton, generatorbuild_euphyllia_torch.py. Pinklongworm crown is coral-anemone-bta atleftcrevice/rightlps05, generatorbuild_bubble_tip_anemone.py, softcrown/column. CanonicalmanifesttracksGLB/generator butno nativepath; recipeswrite/tmp/coral-models. Preserve suppliedsources. Existing customcoralinstaller rigid-only, so a newtorch needs explicitsoft/rigid multi-primitive validation/integration andsavedpackednative; do not relabel softcrownR0 to squeeze through rigidpath. Greenrigidcrest03 is separatestaghorn; no dedicatedGonioporaGLB (palette substitutesothermodels). Nexttargettorch toreplacecottonswabform with fleshy slender tentacles/definedtips/skeleton, actualrawflex and pause/depth parity, thenanemone. No newmodel/code for these yet.
- Proof /tmp/aquarium-aq87-proof-8b2d7cc detachedc52b969, onlyinfraViteconfigdirty. Dev5215pinsc52b969; verifyPID/cwd beforestop. Original5214/5212stale, preserveuser3000/5210. Root sequentialbackgroundBlenderonly/liveuserdocumentuntouched; allnewmodelsused/committed. iCloud offloaded somefiles; exactexistingGitblob5bcd/nativeantler/proofHEAD restored with verifiedhashes, newcandidateoutputsregenerated. No semanticrollback/unrelatedchanges. Fresh lockeddeps cache /tmp/aquarium-dependencies-20261113 unused; barepartialGitcache /tmp/aquarium-git-object-cache-20261113 usedonlyforverifiedrecovery. No globalcloudsettingschanges/deployment. Lunaidle; RootreservesBlender.

## Latest Root checkpoint — 2026-11-13 antler coral and taller secondary crest

This section supersedes older source/count/process details. Full goal remains active and incomplete.

- Root949ccb7 saves/exports/syncs/uses original reef-acropora-antler on primaryleftcrest only.32tips/124runtimecups/28099triangles, highsource245319triangles/1235cups;3packed512tissue/normal/roughnessimages. AO diskbake is sampled into rawA, not a fourth active nativeimage. Native/export/package/generator/provenance committed together, preserving external029675d preliminarypipelinecommit and all suppliedcanonicalmodels. Root neutral/two-size isolated artapproval recorded before promotion; trial captures identify dirtyproofbase d454c27, not exactsource. Explicit baked-pbr honors maps/realLEDshadows, indirectAO/rawGfluorescence/defaultSSS0; legacy companion scatter palette remains separate.
- f4d4f24 enlarges only3upperrightcolonies from1.60/1.75/1.45 to2.05/2.15/1.70 for latestuserverticalfillrequest. Root native review accepts this bounded refinement; highest righttip roughly414->365px laptop, dominantleftnear190px, arch remainsopen. Phone retainsleftsingleisland. Exact native evidence docs/asset-evidence/aq70-11/antler-20261113/ at1440x900/402x874DPR1 ready/noassetfailures/11inhabitants/8phonetargets>=44insideviewport/zerocapturedwarnings-errors.
- Exact isolatedf4d4f24 passes817tests/70files, typecheck16scripts and productionbuild;59focusedartifact/pipeline/material/assemblytests pass. AQ70.11/AQ70.13stayInProgress: all8archetypes/twovariants/fullrubric/physicalscale/wholecolonyandanimatedfishclearance/performance remainopen. Newcolonywholecrownbounds do not certify permeableforks. Fullgoalreferenceartnotaccepted; nextmajorwork remainingcoralarchetypes/variants and broaderreef/fishfidelity, not repeating closureaudits.
- Proof /tmp/aquarium-aq87-proof-8b2d7cc detachedf4d4f24, onlyinfraViteconfigdirty. Dev5215pinsf4d4f24; verifyPID/cwd beforestop. Original5214/5212stale; preserveuser3000/5210. Finalreviewtabclosed/metricsreset; olderstale1298077987remains. Root sequentialbackgroundBlenderonly/liveuserdocumentuntouched; everynewmodel committedandused. Lunaidle; RootreservesBlender. No deployment. CI/FPSdisplayexcluded.

## Latest Root checkpoint — 2026-11-13 supported arch growth

This section supersedes older process/source/count details. Full goal remains active and incomplete.

- d454c27 grows four reused coral colonies on the desktop central arch: small front-facing zoanthids, Montipora plate, green Acropora table. It preserves supplied main foundations/coral geometry, the open arch passage and enlarged single-island phone composition. Native exact-source evidence docs/asset-evidence/aq94/arch-growth-20261113/ shows both sizes ready/no failedassets/11inhabitants,8phone targets>=44px insideviewport, no consolewarnings/errors. Root accepts this bounded art iteration, not full reef/reference fidelity.
- Four saved native empty sockets pass exact exported support/orientation/clearance:4supported/0rejected,384radial samples, zero unsupported samples/cylinder blockers. Initial broadpads were rejected visually and replaced by narrow blended skins/front slopes; final greenbranch moved out ofrightreefshadow. Generator uses seeded isotropic surfacefields and vertex-identity UVassignment after winding correction. Readonly saved-native audit:9282vertices/4empties/3packedimages, positivevolume0.03133588389145, zero boundary/nonmanifoldedges/zeroareafaces. No continuous support/wholecolony/selfintersection/body-clearance certificate.
- Saved packed source splat-fish/blend/reef-center-arch.blend, raw overrides/reef-center-arch.glb, packaged custom-rocks derivative/reports/manifest and generator are committed together; updated model actually used. Reef sync only accepts verified socket children and preserves fish workflow; reserved reef- overrides skipped/rejected by fish learner. Current rockpackages2,874,820bytes; full5–8library/shared2048atlas/NSAfinalart/grounding stillopen underAQ94. Source/provenance mismatch of older runtime foundations vs canonical reports remains underAQ59.
- New assembly options preserve authored rock/maps and omit legacycompanion/scatter without changing defaults. Arch controller uses shared pause/reduced clock; actual shader-expanded coral spheres supply fallback boxes and nav envelopes, failclosed invalidbounds onresize while retaining links. Owned material/depthmaterials disposed; borrowedmaps/geometry preserved. Exact isolatedd454c27:791tests/68files,107focused/5files, final27actualasset/pipeline tests, typecheck15scripts/build pass. Technical0.04scene-radius centerpassage/cap-leg probes pass; not calibrated animatedfish envelopes. No runtimebudget claim; CI/FPSdisplay lanes remain excluded.
- Proofworktree /tmp/aquarium-aq87-proof-8b2d7cc detachedd454c27, only infrastructure Viteconfigdirty; dev5215 pinsd454c27 (PIDverifybeforestopping). Original5214/5212 stale; preserve user3000/5210. Finalnative reviewtabsclosed/metricsreset; oldowned1298077987 remains stale/uncloseable. Root used separate background Blender processes; liveuserdocument untouched. No deployment/configwrites. All Luna agents idle/completed; Root reserves Blender.
- Next major visual work is main coral morphology/texture (current tall cone-like Acropora differs strongly from reference), plus broader reef art/library/bodyclearance/visible hostnesting. Verify exact runtime/native source before modifying supplied work; preserve existing models and persist/use/commit every new model. Avoid more small arch-placement loops or reauditing already-known gates. Luna read-only closure check found AQ73/AQ41 not ready: checked boxes lack current task-scoped art/performance proof. No unsupportedDone.

## Latest Root checkpoint — 2026-11-13 effective PMREM and next arch

This section supersedes older process/source/count details. Full goal remains active and incomplete.

- AQ71: df6227e applied sand intensity, but native identical-pixel A/B exposed Three r187 scene.environmentIntensity override. 3fd9c98 explicitly binds one scene-owned PMREM to PBR roles and protects it from asset disposal; 69cad24 rebalances rear-water fill0.65 with fish0.55/reef0.35/sand0.2 and unchanged ACES0.80/LEDs. Root accepts AC3 exposure at both native sizes; AC4 controlled performance remains open. Evidence docs/asset-evidence/aq71/sand-ibl-20261113/. No FPSdisplay work, no model edits.
- Exact69cad24 passes758tests/66files,45focused tests, typecheck14scripts and production build. Both native snapshots ready/no failures,11inhabitants, finalreload consolewarnings/errors zero. Sand foreground encoded mean luminance0.875452->0.718763 laptop/0.883600->0.741830 phone. This is exposure evidence, not physical radiometry or final reference art.
- Fresh reviewtab closed/metricsreset; earlier stale owned1298077987 at5215 remains uncloseable. Proofworktree /tmp/aquarium-aq87-proof-8b2d7cc detached69cad24, infrastructure-only Viteconfigdirty; dev5215 pins69cad24. Verify PID/cwd before stopping. Original5214/5212 stale; preserve user3000/5210. No deployment/configwrites.
- Next major visual work AQ94: Root additive central arch, preserve existing Gemini/user models; isolated reef-only override sync path before fish side effects, mandated saved packed native/export paths, separate registry/inspection, actual scene use and collider, native two-size review. No new model/pipeline changes yet; full5–8piece library/2048atlas/animated clearance remain open. Luna read-only integration audit only; Root reserves Blender.

## Latest Root checkpoint — 2026-11-13 coral-origin alignment

This section supersedes older process/source/count details below. The full goal remains active and incomplete.

- AQ82source alignment6be5dcc copies/freezes actual mounted coral roots in island-local coordinates; main habitat uses those origins with offsets exactly once. Static canonical tables remain only for omitted-input historical callers. Explicit runtime maps require every mounted entry, reject duplicates/nonfinite coordinates, and include new supplied SPSbase names. Invalid origins fail reef setup/clock safely on resize while native service links remain available. Luna helper/tests and Root integration reviewed; no asset/Blender edits.
- Exact isolated6be5dcc:755tests/66files,75focusedtests/4files, typecheck14scripts and productionbuild pass. Independent Threeworld-transform assertions cover both current layouts and an actual runtime GLB fixture source-bound through LIVE_ROCK_ISLAND_URLS. No new full-taskAC/Done: front stand-off/lifts/clamps, unmeasuredledges, coral-envelope permeability and animated-body clearance still need work. Whole visible nesting is not accepted.
- Native two-size integration evidence docs/asset-evidence/aq82/current-origins-20261113/: ready/no failed assets,11inhabitants,8phone native targets>=44px contained inviewport; recovered phone logs show zero warnings/errors. socket-input-deltas.json audits raw inputs, not runtime anchor-pose samples. Laptop captured before browser disconnection; phone recovered on same exactsource after goalresume. Fresh reviewtabclosed/metricsreset; earlier owned tab1298077987 at5215 remains uncloseable through its stale debugger handle. Preserve user5210tab.
- Proofworktree /tmp/aquarium-aq87-proof-8b2d7cc detached6be5dcc, only infrastructure Viteconfigdirty. Owneddev5215PID57486 pins6be5dcc; verify before stopping. Original5214/5212remain stale until independently restarted; preserve user3000/5210. No deployment/configwrites.
- Externalfb432d2 committed AQ71audit notes plus saved reef-full-model.blend/.blend1; original checkout is now clean apart from this evidence/handoff work. Root did not edit/save/export models. Historical native inventory0b hashes remain historical; do not claim current saved-native/export parity without fresh review.
- AQ71read-only audit found declared sand IBLintensity0.2 not applied to sandBed.group and stale env-module light/exposure comments. CustomShaderMaterial water surface does not consume PBR intensity (compatibility-only). Candidate next bounded visual fix, not yet implemented. AQ21blue-tang task still needs actual rendered movement/retreat art review despite existing checkedACs; no Done from metadata alone. Core reef geometry/arch/library and species-envelopes remain primary larger gaps.

## Current Root checkpoint — 2026-11-13

This section supersedes older process, source and count checkpoints below; retain their milestone evidence as history. Goal remains active/incomplete.

- AQ103water interfacea5e64a2 (Junie implementation, Luna/Root review) replaces noisy static/dots/stripes with enclosure-bounded level shared-wave facets. Root exact two-size native captures at docs/asset-evidence/aq103/interface-20261113/; AC1/4/5/6 accepted. AC2fixture/finalcontrast andAC3frontmeniscus visibility remain open: its front line is above overview frustum. Actual-controller live-uniform test proves pause/reduced/hidden/resume and resource tests pass. No final realism acceptance.
- AQ58fallbackd862bf9 now derives conservative world boxes from actual displayed static rock vertex buffers/matrices after runtime sculpting, replacing canonical manual rock bands in main runtime while retaining coral bases. Mesh BVH remains authoritative when ready. Invalid/missing/skinned/instanced rocks fail closed, retain native links, and cannot be reset ready by update/resize. Source-bound active GLB tests, stale-cache/sculpt/ancestor/nonuniform tests and real controller spawn rejection pass. No animated-envelope/cave certification; old canonical AC2unchecked for current scope. Native proof docs/asset-evidence/aq58/current-fallback-20261113/.
- Exact isolatedd862bf9 verification:748tests/66files,52focused tests/2files, typecheck14scripts and productionbuild pass. Both nativeDPR1sizes ready/no failed assets/no captured warnings/errors,11inhabitants and8phone targets>=44px withinviewport. No Root model/native/export edits.
- Proofworktree /tmp/aquarium-aq87-proof-8b2d7cc detachedd862bf9, infrastructure-only Viteallowlistdirty. Owneddev5215PID40411 pinsd862bf9; verify before stopping. Original5214metadatae5fd2e1 and original5212build/process remain stale; preserve user3000/5210. Completed CUA phases closed/metricsreset. No deployment/configwrites.
- AQ82next: actual rendered coral sockets differ from staticcanonical SOCKET_ANCHOR_POSITIONS_M used by habitat anchors/coralbase bounds. Plan recorded inBacklog58fcf78, no implementation/AC acceptance yet. Preserve current compatibility/clearance; derive actual mounted coordinates without asset rollback. Core geometry/reef-art/metric/animated clearance gates stay open under94/101/59/60/58.
- Concurrent user reef-full-model.blend/.blend1 dirty; preserve. Junie AQ103source/docs are committed and Root-reviewed; remaining annotation/checkpoint notes follow. All Luna agents currently idle/completed after bounded helper/test work. CI/FPS lanes remain excluded.

## Current workspace and delivery

Work in `/Users/ryantrapp/Desktop/Code/aquarium-homepage`, branch `review`. Historical isolated-worktree/PR4 instructions are superseded. Preserve concurrent user changes and candidate assets; stage specific task files only. PR45 was externally merged into main (`34b7279`); current draft PR47 is https://github.com/ryantrappy/aquarium-homepage/pull/47. User handles deployment to `trappserv.er`; never deploy.

User explicitly excludes CI follow-up and FPS-display work because both are done. Do not reopen those lanes from stale task statuses. Root may mark verified tasks Done. Use the Codex subagent settings in AGENTS.md for bounded routine implementation; Root owns review, demanding integration and visual decisions. Only one agent may use Blender; Root currently reserves it.

## Reviewed progress in this goal run

- AQ84/AQ85 Done: heading-based school steering, bank recovery and physical spacing/pass-through regressions (`e4c29e3`, `514c549`).
- AQ75 Done: approved five-service defaults survive fresh missing-file configuration (`fdd1971`). Do not overwrite the ignored local eight-service saved configuration.
- AQ14.2 Done: ambient motion, reduced/pause holds and native exact-size evidence; surface-band/caustic refinement (`50d324c`, `6350beb`). Final art is separate.
- AQ70.2 Done: guarded DEV capture bridge, configuration/navigation/asset readiness and complete deterministic roster staging. Four presets at both target viewports yield eight byte-identical pairs (16 PNGs/sidecars), source `0e958a0`; evidence `docs/asset-evidence/aq70-2/`. Acceptance commit `0717dd5`. Production query is inert; native controls retained. See `docs/rendering.md` for capture usage.
- AQ44 Done (`4bdb54e`): current production integration supersedes old staged-only notes. Individual activation, explicit group disturbance and compatible generation-scoped safe navigation reviewed; 101 focused behavior/navigation/motion/component tests pass.

## Active implementation and review

- AQ70.13: user-requested vertical coverage refinement5514b60 now enlarges the six upper colonies (dominant left2.35/1.65/1.55, right1.60/1.75/1.45). Exact-sourcee5fd2e1 captures in docs/asset-evidence/aq70-13/taller-20261112/ show the crest near180px laptop/306px phone versus350/440 before; headroom/central lane retained. No asset/Blender changes. Shared `reef-layout.ts` transforms feed rendered assembly, runtime obstacle/anchor generation, sand contact ellipses and bubbles. Desktop left/right scales6.0/5.0, portrait4.6; native proof `docs/asset-evidence/aq70-13/layout-20261112/`, source `091caca`. Larger first trial was rejected for edge cropping. Supplied GLBs/Blender unchanged. Metric scale, central arch, depth/colony variation and final reference acceptance remain open. Main runtime rebuilds navigation from current placements; do not falsely claim static reef-habitat.json was regenerated.
- AQ86: corrected repeated alpha attenuation (`35581ed`): offscreen radiance NoBlending, premultiplied additive composite/fallback, tank-only ray segment and exception-safe render state. Shared surfaceY matches visible surface, shaft and caustic projection; d629dd4 then raises it to4.4 for a narrower top strip.66 focused tests/typecheck pass. Native evidence `docs/asset-evidence/aq86/compositing-20261112/`; rear sand seam, final shaft/haze art, freeze and controlled budget gates remain open.
- AQ49: reduced-motion controller fix committed51e4274. Actual controller regression fails against old expression and passes with complete pose/clip/turn hold and no catch-up. Native exact two-size evidence under docs/asset-evidence/aq49/reduced-motion-20261112/; phone pixels identical, laptop44tiny caption-area pixels differ but all anchors stable. AC4 accepted; full turning art remains open.
- AQ74: apparent newer Blender-only export gap resolved read-only (`8bfde04`).68ffe2c only removed unused images; compared mesh topology/UVs/weights, rig rest transforms, actions, material links and retained image pixels are identical. Evidence `docs/asset-evidence/aq74/blend-freshness-review.json`. Native head/articulation/click review remains. No model edits/export/sync performed.
- AQ59: renderer material made neutral carbonate with restrained coralline; reused existing height samples for derivative normals (`5475d14`, `935357d`). Geometry unchanged; exact-export silhouette/cave/support/final art open. No measured speedup claimed.
- AQ76: accumulated LOD animation time, full-school lazy upgrades and visible-queue progress fixed; low-frame adaptive windows now evaluate by elapsed time. Existing evidence fails runtime budgets and has attribution limits. Recovery EMA threshold13ms may be unreachable on60Hz; unresolved, not acceptance. CI/FPS lanes remain excluded.
- AQ41: current CPU-only Node raw samples under `docs/asset-evidence/aq41/`; no browser/GPU budget or population-cap acceptance.
- AQ73/AQ70.12 checked criteria have stale/contradictory historical evidence; current sand integrated, but no controlled no-regression proof or final physical-grain/reference acceptance. Do not equate checked boxes with complete proof.
- AQ70.12 user-directed substrate polish keeps the foreground warm and bright, adds analytic ripple normals and view-responsive grain glints, sharpens shared caustics with RGB dispersion and reef-white tint, half-buries scale-distributed scatter, and stratifies the front-glass edge. The 96/64/48 scatter instances total 208. The 733-test suite, typecheck, and production build pass; no browser visual capture was taken because the Chrome profile was already occupied. AQ70.12 remains open for rubric, physical-grain/reference art, contact-grounding, and measured-budget acceptance.

- AQ80 Done after Root GO decision review (b7dd2b3); heavy front reflections still prohibited. AQ102 now In Progress; functional enclosuree5fd2e1 has clear panes/corner seams/lips and true side reflection targets256x384/noMSAA. UpdatesHigh2Hz/Balanced1Hz staggered, Low and zoom/inspection off, excluded from depth/picking/recursion.9 pass tests cover lifecycle/cache/recovery. Native shader/link checks pass; bottom-lip framing and controlled reflection cost/final art remain open; preserve native links and clear fish/coral readability. All Luna agents currently completed/idle.

- AQ87 distribution handoff95f9b1c preserves species staging bands through collision-safe search/mesh relocation, separates ecological height strata from horizontal identity lanes and records copied inhabitant positions. Root accepts AC2/4/5 for the current eight-service roster in exact-source8b2d7cc two-size evidence under docs/asset-evidence/aq87/distribution-20261112/. AC1/3 remain open: upper-half clown band/anchor exceptions and full animated-body clearance need resolution. All11 staged inhabitants stay in bands; eight phone targets exceed44px.
- AQ12.1 continuous turns externally implementeddd2af7a and Root reviewed/Done in8b2d7cc. Current runtime16rig clip/overlay reset/pause checks pass; the --runtime verifier option follows actual URL mappings. AQ49 old65degree reversal limit is superseded by115degreeAQ12.1; AQ49 remains open for full art.
- AQ59 audit warning: current runtime reef-full-model-left/right GLBs differ from canonical live-rock-island manifests/socket evidence and have no embedded maps; renderer clears imported maps anyway. Existing canonical evidence cannot certify these runtime exports. Verify native source/library before changing historical AQ94/AQ101 completion claims. No asset changes made in this review.

## Verification and local processes

Verify only1440×900 and402×874 CSS pixels, DPR1. Use CUA Chrome3 for browser interactions. Native true PNG: CDP Page.captureScreenshot format png, fromSurface true, captureBeyondViewport false, NO clip; verify IHDR. Main-world bridge needs CDP Runtime.evaluate (DOM-isolated evaluate cannot see it). Reset overrides/close owned tabs; immediately send completion_summary after each CUA phase. All completed-phase tabs were closed.

Owned local servers: dev5214 currently pins sourcee5fd2e1 in VITE_GIT_COMMIT; restart with the new source revision before claiming exact evidence after source changes. Production5212 now serves the e5fd2e1 enclosure/taller-colony build. Verify PID/cwd/command before stopping; do not disturb user3000/5210. Builds overwrite .output, so restart owned production after rebuilding. Before-worktree5213 was stopped; preserve its files. No deployment/sign-in/service-config writes occurred.

Historical milestone verification at e5fd2e1: all722tests/65files, productionbuild and typecheck including14script checks pass; production capture strings absent. Both native target viewports have ready snapshots/no failed assets and no captured shader errors. Glass art/cost gates remain open; no final photorealism acceptance.

Live Blender holds a dirty `src/rendering/assets/corals/blend/reef-full-model.blend`; leave it untouched without preserving its work. Root only inspected it. Saved blue-tang comparisons used separate background processes sequentially. No Root model edits have been made. Every future Blender edit must obey save/packed texture/export/sync/Git rules in AGENTS.md.

Latest exact-source verification: detached /tmp/aquarium-aq87-proof-8b2d7cc, app source8b2d7cc, all732tests/65files, typecheck14scripts and productionbuild pass. Proof-only Vite fs allow-list handles real /private/tmp path and shared package symlinks. Dev5215 PID85779 was used for native two-size distribution evidence; capture browser tab closed/metrics reset. Original5214 metadata remains stale e5fd2e1; original production5212 must not be claimed current after later builds without restart. Preserve concurrent user3f2bf70 substrate work; its733-test assertion is the user checkpoint, separate from Root exact-source732verification. No Root Blender edits or deployment.

## Latest Root review — 2026-11-12 rear contact and source audit

- 0b9a266 fixes the CPU coral-grade reference to extrapolate saturation like GLSL; runtime shader/art unchanged. Luna implementation, Root review and25material/assembly tests pass; AQ88 stays open for two-size art/runtime-budget acceptance.
- bfb8e9c records read-only native/export evidence under docs/asset-evidence/aq59/runtime-source-audit-20261112/. AQ94/101 reopened: native sources have two merged foundation meshes, not5-8reusable rock modules or a2048atlas; runtime exports differ from canonical manifested/measured files. No live Blender source edits/save/export by Root. Current dirty reef-full-model.blend/.blend1 are concurrent user work; preserve them.
- 249eb98/d7ca9ae add six exact coral-reference pages and correct the inventory to22exactimage pages plus11resource links. AQ70.1AC5/6accepted; missing25imagecoverage, actualpixelreview/calibrationbaseline, caustic-frequency method and exact asset-license shortlist remain open.
- 912994c fixes a native shader failure from user substrate3f2bf70: mapless sand-edge strata now use an explicit UV varying.219e3da softens only rear-floor contact and removes arbitrary lateral sand vignette. Root acceptsAQ86AC4 from native1440x900/402x874DPR1 before/after under docs/asset-evidence/aq86/rear-seam-20261112/. Clear laptop channel max row jump108.25→28.66 (~73.5%reduction); physical boundary remains. No shaft/haze final art or runtime-budget acceptance. Corrected load captured zero warnings/errors.
- Isolated exact219e3da passes43focusedtests/4files, typecheck14scripts and productionbuild. Previous exact732fullsuite at8b2d7cc remains historical; no new full-suite claim. Proof worktree /tmp/aquarium-aq87-proof-8b2d7cc now detached219e3da (onlyproofViteconfigdirty); owneddev5215 pins219e3da. Original5214e5fdmetadata and original5212 stale; never claim current without restart. Completed native reviewtab closed/metricsreset.
- Concurrent JunieAQ103 extracts/replaces water-surface rendering and updates requirements/rendering/AQ39/AQ103/scratch; preserve these uncommitted files and Root-review them after handoff. No deploy. Current authoritativeAQ49status isDone (separate final asset art/clearance still tracked elsewhere); earlier checkpoint text saying InProgress is historical.
