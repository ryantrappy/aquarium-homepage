# AQ-82 Review Artifact — Permeable Coral Interaction Zones & Mounted-Socket Habitat Anchors

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-82
Owner: @root
Updated: 2026-12-23
Upstream: docs/fish-behavior-design.md, docs/habitat-navigation-core-contract.md, AQ-82
Downstream: src/rendering/scene/reef-mesh-navigation.ts, src/rendering/scene/reef-fresh.ts, src/rendering/scene/reef-assembly.ts, src/rendering/scene/aquarium.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Evidentiary
> - **Backlog Reference**: `AQ-82`
> - **Summary**: Verification of rigid calcified coral-base collision vs. permeable soft-anemone and branching-SPS upper canopy interaction zones, socket/mounted-origin typed habitat anchor derivation, active motion interactions, and live WebGPU Max two-viewport (`1440×900` and `402×874`) inspection.

## 1. Architecture summary

- **Rigid cores vs. permeable canopies (AC #1 & #3)**:
  - `src/rendering/scene/reef-assembly.ts`: monolithic `coral-canopy-crest` boxes are replaced by tight `coral-base-${socket}` calcified stalk bounds (`CORAL_BASE_HALF_EXTENT_M = 0.07`, `CORAL_BASE_HEIGHT_M = 0.06`) alongside exact rock solids (`reef-assembly.test.ts`).
  - `src/rendering/scene/reef-mesh-navigation.ts`: `coralMeshBoxes()` computes a tight calcified lower base/stalk core (`32%` lower height, `56%` central lateral footprint) for every branching SPS coral (`isBranchingSpsCoralAsset()`). `createReefMeshNavigation()` exposes species-scoped capsule queries in `queryCapsuleForSpecies`:
    - `ocellaris-clownfish`: soft host-anemone tentacles (`softAnemone`) remain permeable while all rigid rock and non-host corals stay strictly blocked.
    - `BRANCHING_SPS_SHELTER_SPECIES` (derived from `fish-behavior.ts`: `blue-green-chromis`, `banggai-cardinalfish`, `lyretail-anthias`, `six-line-wrasse`, `blue-tang`, `flagtail-grouper`): upper branching SPS canopies are permeable while calcified lower stalks (`branchingSpsBase`), non-branching corals (including host anemone), and the watertight live rock BVH stay strictly blocked.
- **Mounted-origin & socket-derived typed anchors (AC #2)**:
  - `instantiateModularReefHabitat()` derives `hostAnemone`, `branchingCoralShelter`, `branchingCoralRefuge`, `rockPerch`, `foragingPatch`, `grazingSurface`, and `sandBurrowEntrance` from `snapshotMountedCoralOrigins()` (fail-closed on missing/duplicate/nonfinite origins).
  - `createReefFreshHabitatAnchors()` in `src/rendering/scene/reef-fresh.ts` accepts `queryCapsuleForSpecies` from `src/rendering/scene/aquarium.ts` so branching SPS shelter/refuge/outcrop anchors seat inside permeable upper Acropora crowns (verified clear of rock BVH and calcified stalks, with fallback to the crown fringe when obstructed).
- **Active anchor pose integration (AC #4 & #5)**:
  - `stepSwimmingFish()` and `stepSwimmingSchool()` integrate `evaluateAnchorInteractionOffset()` via `applyAnchorInteraction()` for anemone nesting, branching-coral sheltering, rock-ledge perching, burrow hover/lookout/retreat, and coral-base grazing.
  - Automated tests in `src/rendering/scene/reef-mesh-navigation.test.ts`, `src/rendering/scene/reef-fresh.test.ts`, `src/rendering/scene/reef-assembly.test.ts`, and `src/rendering/scene/habitat-anchor-interactions.test.ts` verify permeable canopy vs. solid stalk/rock blocking and NaN-free, solid-rock-free active motion across both `1440×900` (wide) and `402×874` (narrow) habitats.

## 2. Live native Chrome WebGPU Max verification (AC #6)

Verified on the integrated Reef Fresh aquascape (`?reefQuality=max`, `Max fish` = 22 inhabitants, `data-renderer="webgpu"`, `Mesh navigation ready`, `0` console errors/warnings):

### Laptop `1440×900`
![AQ-82 permeable coral interaction zones at 1440x900](webgpu-max-permeable-corals-1440x900.jpg)

- `Banggai Cardinalfish` tucked among the outer purple staghorn Acropora branches (left crest), `Lyretail Anthias` among the far-left rose branching coral, `Blue-green Chromis` school hovering over the right branching Acropora, `Ocellaris Clownfish` over its right-front host anemone, `Tailspot Blenny` perched on the arch crest, `Copperband Butterflyfish` probing the Turbinaria shelf, `Firefish` & `Yellow Watchman Goby` at foreground sand burrows, and `Royal Gramma` under the arch.
- Front & rear depth ordering intact (`Regal Blue Tang` behind `Yellow Tang`, `Flame Angelfish` in front of the central arch, `Royal Gramma` inside/behind arch); `minHit 67×51 px`, all 22 native links intact.

### Mobile `402×874`
![AQ-82 permeable coral interaction zones at 402x874](webgpu-max-permeable-corals-402x874.jpg)

- `scrollWidth = 402` (no horizontal overflow), `18` visible / `4` occluded links, `minHit 44×44 px`, all 22 native links intact, `0` console errors/warnings.

## Reproduction

```sh
npx vitest run src/rendering/scene/reef-mesh-navigation.test.ts src/rendering/scene/reef-fresh.test.ts src/rendering/scene/reef-assembly.test.ts src/rendering/scene/habitat-anchor-interactions.test.ts
```
