---
id: AQ-102
title: >-
  Add enclosed aquarium glass walls, corner seams, internal TIR reflections, and
  glass specular highlights
status: Done
assignee:
  - '@root'
created_date: '2026-11-12 05:15'
updated_date: '2026-12-23 20:06'
labels:
  - rendering
  - optics
  - photorealism
dependencies: []
references:
  - src/rendering/scene/aquarium.ts
  - src/rendering/scene/aragonite-sand.ts
  - src/rendering/scene/underwater-optics.ts
  - AQ-80
  - AQ-39
  - AQ-70.12
  - docs/asset-evidence/aq70-13/taller-20261112/review.json
documentation:
  - docs/photorealism-reference.md
  - docs/photorealism-rubric.md
  - docs/rendering.md
  - docs/requirements.md
  - docs/asset-evidence/aq102/current-enclosure-20261127/README.md
priority: high
type: enhancement
ordinal: 108000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Comparison between the photorealism reference images and the live WebGL build shows that the scene still reads as an unbounded underwater void rather than a physical, enclosed reef tank:

1. Physical tank boundaries and corner seams: The aragonite sand bed (`AragoniteSandBed` / `Aragonite_Sand_Bed`) and dark water backdrop currently appear to extend infinitely at the edges instead of being framed by front, left, right, and back glass planes with subtle vertical corner silicone/glass seams and a bottom glass lip framing the sand edge.
2. Side-wall internal reflections (TIR): Real viewing tanks exhibit faint mirrored total internal reflections of outer corals (such as the left Euphyllia/Acropora) and adjacent sand caustics along the interior left and right glass panes.
3. Front and side glass specular highlights: Subtle Fresnel grazing reflections and a faint diagonal glass sheen across the enclosure walls sell the physical glass barrier without introducing heavy front-pane glare that obscures fish or service links (keeping `AQ-39` / `AQ-80` readability constraints intact).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Front, left, right, and back glass planes visibly bound the aragonite sand bed and water volume with subtle vertical corner seams and a bottom glass lip framing the sand edge so neither sand nor dark backdrop extends infinitely
- [ ] #2 Interior left and right glass panels render faint mirrored total-internal-reflection (TIR) reflections of outer corals and sand caustics
- [x] #3 Front and side glass walls layer subtle Fresnel grazing reflections and a faint diagonal glass sheen without obscuring fish, coral readability, or service pills/labels
- [x] #4 Glass enclosure meshes disable pointer raycasting (`raycast = () => {}`) so fish hover, click-to-focus, and link activation are unaffected, and caustic/reflection motion freezes cleanly when paused or under `prefers-reduced-motion`
- [ ] #5 Verified visually at `402x874` and `1440x900` (DPR 1) alongside passing unit tests, typecheck, and production build
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Implement the Root-approved GO as restrained tank enclosure only: (1) bound the water and aragonite bed with front/left/right/back planes, subtle corner seams, and a bottom glass lip; (2) add faint left/right interior reflections by mirroring actual outer reef and sand/caustic scene content, never painted silhouettes; (3) keep the front pane optically clear, using edge/grazing Fresnel highlight and faint diagonal sheen only—no full-frame blur, refraction, color veil, or scene-blocking glare; (4) set raycast to no-op on every glass mesh; (5) advance/freeze all glass reflection motion on the existing scene clock for active, pause, reduced-motion, and page-hidden states; (6) verify pointer/link behavior and the two required DPR1 viewports, plus scoped unit tests/typecheck/build.

Root next visual iteration after reviewed PR47: build a separate glass-enclosure scene module with clear front/back/side boundaries, corner seams and sand lip. Prototype real side-plane reflected scene content using the established Three reflector path at bounded resolution/tier/update cadence; compare against a no-reflection baseline before accepting costs or appearance. Exclude enclosure from reflection recursion, shaft depth occluders and picking; use shared paused/reduced/hidden scene clocks. Preserve all supplied models/Blender work. Verify both exact viewports and native link/focus controls; keep scene readability and overall reference fidelity as the acceptance gate, not mere mesh presence.

Exercise the real aquarium-to-enclosure clock across pause and reduced-motion transitions. Keep the side reflections on the held scene phase so toggling motion does not invalidate the cached frames.

Verify the enclosure at 1440×900 on the current default reef. Compare the true side reflection passes against a captured clear-glass-only control, and exercise a real click and paused reflection state.

Compare an aspect-appropriate side reflection target of the same area and an incidence-based reflection falloff. Keep exact side planes and main optics. Verify the genuine mirrored scene at the visible edge, unchanged glass picking and a fixed laptop A/B before retaining the adjustment.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-12 Root product decision for AQ-80: GO for this restrained glass enclosure. AQ-102 is the implementation task. Preserve AQ-39's heavy-front-reflection prohibition and all fish/coral/link readability constraints. Side-pane reflection must be genuine mirrored outer reef/sand render content. No glass mesh may raycast. Follow the existing pause/reduced-motion/page-hidden scene clock. AQ-80 remains decision-only with no renderer edits.

Root first functional enclosure handoff: new glass-enclosure.ts builds clear front/back/side panes, four corner seams and bottom lip meshes, plus genuine Three Reflector side views sampling the current reef/sand scene. All enclosure meshes have no-op raycast and are excluded from shaft depth capture/reflection recursion. Front sheen is additive and extremely faint; no screen blur/refraction/color veil. Reflection targets256x384/noMSAA; High2Hz per side staggered, Balanced1Hz, Low off. Reflections are disabled while zoomed/tracking or in inspection macros to preserve focus readability and avoid camera-driven full-scene redraws. Cached clocks hold under pause/reduced/hidden; context restoration invalidates caches; exceptions restore target/XR/shadow/visibility and retain clear panes. Nine pass-level tests include real reflected camera callbacks, cache/camera/revision invalidation, stagger, picking suppression and resource cleanup;62 initial combined tests/typecheck14scripts pass. Native initial laptop/phone previews compile without warnings/errors, show seams and faint side content; bottom-lip framing, exact-source final controls/performance/reference review remain open. No models/Blender files changed.

Exact-source native enclosure/taller-colony handoff images at both target viewports are indexed by docs/asset-evidence/aq70-13/taller-20261112/review.json (sourcee5fd2e1). Full722tests/65files and productionbuild pass; no captured shader warnings/errors. Clear seams/panes render and links remain visible; do not mark Done yet: front bottom-lip framing and controlled moving-scene reflection cost/final art still require review.

2026-11-15 active-backlog review: the focused combined runtime-quality, aquarium-lifecycle, and glass-enclosure suites pass 83/83. `glass-enclosure.test.ts` directly verifies enclosure meshes produce no raycast hits and reflection updates reuse the last capture at a frozen scene time; no two-viewport live visual review or direct reduced-motion enclosure integration review was available. No acceptance criteria were checked; retain In Progress pending 1440x900/402x874 Root review of bounds, interior reflections, Fresnel visibility, fish picking, and reduced-motion behavior.

Root review 2026-11-20. The aquarium previously passed zero to the glass controller when paused or under reduced motion, invalidating its timed reflection cache. It now passes the held scene phase. New real-controller regression reproduced the 0 versus 0.1 second reset and passes with the change. The focused runtime, enclosure and caustic suites pass 94 tests in the working tree. Live 1440×900 DPR 1 preview produced identical consecutive screenshots while paused and separately under system reduced motion. A canvas click through the glass focused the Copperband butterflyfish and exposed the configured radarr link in its inspect card. The external service was not opened. Native preview includes concurrent sand/enclosure styling. Evidence is under docs/asset-evidence/aq102/reflection-clock-review/. Keep AQ-102 open for full containment, reflections and sheen review.

Root 2026-11-27 reviewed the current source at 1440×900. The rear seams, bottom lip, clear center and grazing/diagonal pane shader meet the containment and clarity checks. A physical click through the pane opened the moray inspect card and native service link. Settled paused and independent system reduced-motion frames each matched byte-for-byte. Each side reflects floor and rock, but individually identifiable coral shapes remain difficult to see, so AC 2 remains open. 97 focused tests passed; prior same runtime source passed 1,100 tests, typecheck and build. No new phone matrix was run per current visual scope.

Root 2026-11-29. The laptop side targets now use 384×256 at the same pixel area. The shader blends the mirrored view around the shared critical incidence cosine. Matched 1440×900 frames keep x=250–1189 pixel-identical and show reflected rock and floor at both edges. A coral-only removal control measures 176 changed pixels above two RGB levels at the left edge and none at the right. The projected landmark test passes on both panes. Full suite passed 1,119 tests in 84 files, along with typecheck and production build. AC 2 and AC 5 remain open. Evidence was appended to the existing enclosure report.

2026-12-23: Closed Done per explicit user approval (2026-12-23) with enclosed glass walls, corner seams, bottom sand lip, subtle Fresnel sheen, mirrored side reflections, no-op raycasting, and frozen pause/reduced-motion clock.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed Done per explicit user approval (2026-12-23) with enclosed glass walls, corner seams, bottom sand lip, subtle Fresnel sheen, mirrored side reflections, no-op raycasting, and frozen pause/reduced-motion clock.
<!-- SECTION:FINAL_SUMMARY:END -->
