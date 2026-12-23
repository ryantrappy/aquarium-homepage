---
id: AQ-82
title: >-
  Replace monolithic coral canopy collision boxes with permeable coral
  interaction zones and socket-derived habitat anchors
status: Done
assignee:
  - '@root'
created_date: '2026-11-08T20:07:00Z'
updated_date: '2026-12-23 20:41'
labels:
  - behavior
  - navigation
  - rendering
dependencies:
  - AQ-45
  - AQ-58
references:
  - src/rendering/scene/reef-assembly.ts
  - src/rendering/scene/habitat.ts
  - src/rendering/scene/habitat-anchor-interactions.ts
  - src/rendering/scene/motion.ts
  - src/simulation/habitat-navigation.ts
documentation:
  - docs/fish-behavior-design.md
  - docs/habitat-navigation-core-contract.md
priority: '2'
type: enhancement
ordinal: 89000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Currently, fish-coral collision handling treats the entire coral canopy as an impenetrable solid box, making it appear as if fish are repelled by an invisible forcefield and cannot interact with corals at all:
1. In src/rendering/scene/reef-assembly.ts, LEFT_ISLAND_LOCAL_OBSTACLES_M and RIGHT_ISLAND_LOCAL_OBSTACLES_M define giant monolithic 'coral-canopy-crest' AABBs covering the upper coral mounts. Once scaled by island uniformScale (3.5 desktop / 2.5 mobile) and inflated by fishClearanceRadius (0.22-0.57 scene units), fish are blocked far outside the coral branches and soft tentacles.
2. instantiateModularReefHabitat() only emits 3 grazingSurface anchors hardcoded to compatibleSpecies: ['yellow-tang'], omitting socket-derived anchors for mounted host anemones (hostAnemone at socket_anemone_crevice_01), branching SPS colonies (branchingCoralShelter / branchingCoralRefuge at socket_sps_crest_*), Euphyllia/leather ledges, rock perches (rockPerch), foraging patches (foragingPatch), and sand burrows (sandBurrowEntrance).
3. resolveSafeAnchorInteractionTarget() in src/rendering/scene/habitat-anchor-interactions.ts checks isWaterSegmentSafe() against all solid obstacles unconditionally, ignoring offset.softTentacleOverlapAllowed and blocking fish from entering their own compatible coral/anemone interaction envelopes, and stepSwimmingFish() in src/rendering/scene/motion.ts does not apply evaluateAnchorInteractionOffset() during active anchor visits.

Separate rigid calcified collision cores (live rock and stony coral bases/stalks) from permeable soft-coral crowns and inter-branch shelter envelopes, emit typed socket-derived habitat anchors for mounted corals, and wire species-compatible coral interactions into runtime fish motion.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Monolithic coral-canopy-crest obstacle boxes in src/rendering/scene/reef-assembly.ts are replaced with tight collision bounds limited to rigid rock and calcified coral bases/stalks so fish can swim naturally close to coral crowns without clipping through solid rock.
- [x] #2 instantiateModularReefHabitat() derives typed HabitatAnchorLocation entries directly from mounted coral sockets and island features (including hostAnemone, branchingCoralShelter, branchingCoralRefuge, rockPerch, foragingPatch, grazingSurface, and sandBurrowEntrance) with species compatibility aligned to docs/fish-behavior-design.md.
- [x] #3 resolveSafeAnchorInteractionTarget() and habitat navigation allow compatible species to enter permeable coral interaction zones (honoring softTentacleOverlapAllowed for ocellaris-clownfish in hostAnemone and reduced-clearance shelter entry for damselfish/cardinalfish/wrasses in branching SPS) while still preventing penetration into rigid rock or stony bases.
- [x] #4 stepSwimmingFish() in src/rendering/scene/motion.ts integrates evaluateAnchorInteractionOffset() so fish visibly nestle in host anemones, shelter among coral branches, perch on rock ledges, and graze near coral bases during active behavior states.
- [x] #5 Unit and integration tests verify that compatible species reach and interact with coral anchors at both 1440x900 and 402x874 viewports without NaN poses, solid-rock penetration, or degraded service-link picking.
- [x] #6 A browser demonstration on the integrated reef shows front and rear depth ordering, obstacle-aware movement and at least one species-appropriate interaction at an anchor derived from measured geometry or a mounted socket. Anchor availability follows measured support and clearance.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Root agent reviews the completed work before the task is marked Done.
- [x] #2 Codex subagents follow the model and reasoning settings in AGENTS.md.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Root current-source alignment: existing typed coral interactions are implemented, but habitat generation still uses canonical socket coordinates even though runtime mounts now use different reef-full-model exports. Derive a copied island-local socket-position map from actual assembled rock nodes, pass it explicitly to habitat derivation, and use it for coral-base bounds and socket anchors. Preserve canonical defaults for historical/offline callers; an explicit runtime map must not fall back to stale coordinates for missing entries. Keep species compatibility, conservative clearance, placement and navigation contracts. Validate nested/transformed socket extraction, updated runtime nodes, missing/duplicate/nonfinite handling, actual GLB-backed differences and focused controller/reef tests. Full animated clearance/permeability art gates stay open.

Refined current-source approach: copy origins from AssembledCoralBinding.root.position after actual mount offsets, rather than independently reconstructing socket node transforms. Mounted roots are direct children of the reef and are the renderer truth, so nested socket transforms or future authored changes cannot make habitat disagree with the placement actually used. New optional mounted-origins input is explicit and fail-closed for missing/duplicate/nonfinite mounted entries, with no stale canonical fallback; historical callers that omit it retain canonical defaults. Preserve front stand-off/lifts/species profiles and use offsets exactly once. Validate mount-origin maps are copied, transformed parent does not double-apply, and actual runtime GLB socket differences flow through to anchors/rigid-base origins. Nested export anatomy itself is not newly certified by this alignment.

Final AQ-82 permeable coral interaction zones & integrated Reef Fresh completion (2026-12-23): 1. Extend coralMeshBoxes() and createReefMeshNavigation() in src/rendering/scene/reef-mesh-navigation.ts to split branching SPS coral boxes into a rigid calcified lower base/stalk core plus a permeable upper branch canopy crown for compatible branching-coral shelter species (blue-green-chromis, banggai-cardinalfish, lyretail-anthias, six-line-wrasse, mccoskers-flasher-wrasse, blue-tang) while strictly keeping rigid live rock, calcified coral bases, and all non-branching corals solid. 2. Expose branching-SPS shelter species in queryCapsuleForSpecies alongside ocellaris-clownfish host-anemone soft access, and keep Reef Fresh branching coral anchors tucked comfortably at the crown fringe/canopy so compatible species visibly shelter among branches without rock penetration. 3. Add unit and integration tests in reef-mesh-navigation.test.ts and reef-fresh.test.ts verifying permeable SPS canopy entry vs solid calcified base/rock blocking, anemone nesting, blenny perching, base grazing, and zero NaN/rock-penetration/degraded picking across both 1440x900 and 402x874. 4. Verify live on native Chrome WebGPU Max at 1440x900 and 402x874, save Before/After evidence under docs/asset-evidence/aq82/, and finalize AQ-82.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root current-source audit: runtime habitat still uses SOCKET_ANCHOR_POSITIONS_M from canonical socket reports although rendered coral mounts use reef-full-model GLB nodes. AQ58fallback source split is now corrected in d862bf9 without changing anchor derivation. Planned actual-mounted socket-position alignment remains next; no implementation/AC acceptance underAQ82 yet. Do not treat completed fallback coverage as coral permeability or anatomical contact acceptance.

Luna bounded implementation/Root integration: snapshotMountedCoralOrigins copies/freezes actual mounted-root local positions including mount offsets; explicit habitat input rejects duplicate/nonfinite/missing mount origins and never falls back to canonical coordinates. Canonical omitted-input callers remain supported with unchanged tuple table. Calcified bases iterate actual supplied SPSmounts, including new crest names. Main aquarium supplies real binding origins and fails reef setup safely on invalid geometry, including resize; native service links remain available. Root review75focusedtests/4files and typecheck14scripts pass. Actual runtimeGLB-based fixture proves moved crest03anchors/bases follow renderer; both current scaled/yawed view layouts compared against Threeworld positions; offsets used once/copy isolation tested. This is a verified source-alignment handoff; full coral permeability/visible nesting, measured ledges, animated clearance and final art remain open. No model/asset/Blender changes. Final native integration evidence follows.

Root final exact-source6be5dcc handoff: all755tests/66files,75focusedtests/4files, typecheck14scripts and productionbuild pass. Native1440x900/402x874DPR1 ready snapshots/PNGs under docs/asset-evidence/aq82/current-origins-20261113/ retain11inhabitants and8phone native targets>=44px, allwithinviewport; recovered phone browser log has zero captured warnings/errors. Laptop capture preceded browser-session disconnect; recovered phone capture uses sameexact6be5dcc source. Input socket delta audit is explicitly not sampled runtime anchor poses. Main map alignment/offset/transform/failure behavior reviewed, but fullAC2includes measuredislandfeatures andAC3/4/5requirevisiblepermeability/nesting/animatedclearance, which remainopen. Existing front stand-off/lifts/clamps retained. No model/Blender edits or asset promotion by Root.

2026-11-15 active-only verification: confirmed existing Root/Luna mounted-origin implementation is present and wired from actual AssembledCoralBinding.root.position into instantiateModularReefHabitat; explicit runtime origin maps reject missing/duplicate/nonfinite entries and do not fall back to canonical reports. Focused reef-assembly, reef-mesh-navigation, habitat-anchor-interactions, motion, and aquarium-lifecycle suites pass 158/158, covering runtime GLB offset propagation, base bounds, typed anchors, compatibility, motion, safe positions and both requested viewport fixtures. Existing Root evidence is source-pinned to 6be5dcc; it still leaves full coral permeability/nesting, measured island features, animated clearance, visual acceptance and AC5 service-link/picking gates open. No implementation or model changes made; keep Root review and all open criteria pending.

2026-12-01 consolidation: owns the remaining live assembly and demonstration of typed habitat anchors from AQ-14.4 and AQ-34. AQ-45 continues to own the species interaction engine.

2026-12-23 completion: extended coralMeshBoxes() and createReefMeshNavigation() in src/rendering/scene/reef-mesh-navigation.ts with isBranchingSpsCoralAsset() and profile-derived BRANCHING_SPS_SHELTER_SPECIES so compatible branching-coral sheltering species enter permeable upper branching SPS canopies while calcified lower stalks (branchingSpsBase), non-branching corals, and watertight live rock BVH remain strictly blocked alongside ocellaris-clownfish host-anemone soft access; wired queryCapsuleForSpecies from src/rendering/scene/aquarium.ts into createReefFreshHabitatAnchors() (src/rendering/scene/reef-fresh.ts) so branching SPS shelter/refuge/outcrop anchors seat inside permeable upper Acropora crowns; added unit and two-viewport (1440x900 & 402x874) integration tests in reef-mesh-navigation.test.ts and reef-fresh.test.ts; verified live on native Chrome WebGPU Max at 1440x900 and 402x874 (docs/asset-evidence/aq82/permeable-corals-review.md, 0 console errors). Passed npm run typecheck (22 scripts), check-reef-asset-manifests.mjs (32 files), verify-fish-clip-player.mjs --runtime, npm test (132/132 files, 1,406/1,406 tests), npm run build, and backlog doctor.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Replaced monolithic coral canopy blocking with rigid calcified coral-base/rock collision cores plus permeable soft-anemone and branching-SPS upper-canopy interaction zones, wired socket/mounted-origin typed anchors and species-aware canopy queries across modular and Reef Fresh habitats, verified NaN-free/rock-safe interactions and native picking across 1440x900 and 402x874 in automated suites and live Chrome WebGPU Max.
<!-- SECTION:FINAL_SUMMARY:END -->
