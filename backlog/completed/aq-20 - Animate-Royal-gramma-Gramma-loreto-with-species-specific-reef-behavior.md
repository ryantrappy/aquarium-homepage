---
id: AQ-20
title: Animate Royal gramma (Gramma loreto) with species-specific reef behavior
status: Done
assignee:
  - '@Sol'
created_date: '2026-11-03 04:37'
updated_date: '2026-12-23 20:06'
labels: []
dependencies:
  - AQ-12
references:
  - 'https://www.saltcorner.com/AquariumLibrary/browsespecies.php?CritterID=195'
  - 'https://www.youtube.com/watch?v=ILqLqAAEGLc&t=60s'
  - 'https://www.youtube.com/watch?v=FJOreYB0Knk&t=0s'
documentation:
  - docs/reef-fish-roster.md
  - docs/requirements.md
  - docs/open-source-asset-and-motion-research.md
priority: '21'
type: enhancement
ordinal: 121000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Roster ID: `royal-gramma`. Implement this fish as an independently reviewable species task following [docs/reef-fish-roster.md](docs/reef-fish-roster.md). The selected adult visual baseline is adult purple forebody and yellow rear half. Its scene placement is near a cave, ledge, or rocky overhang. Animate its distinctive routine as: hover just outside a crevice, reorient head-up or head-down against the rock plane and occasionally swim inverted, make a compact inspection loop, then return to the same refuge. These animation details are design inferences from the cited biological and habitat references, not measured speed or fin-beat claims. Use visual references to establish anatomy and behavior; production assets must follow the licensed asset direction in AQ-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The rendered fish visibly matches the adult Royal gramma baseline (Gramma loreto) and its diagnostic traits above, reviewed against the linked species references.
- [ ] #2 Its characteristic motion is visibly distinct and follows this task's behavior brief: hover just outside a crevice, reorient head-up or head-down against the rock plane and occasionally swim inverted, make a compact inspection loop, then return to the same refuge.
- [ ] #3 Swimming shows coordinated body deformation, fin and tail propulsion, and biologically plausible turns rather than rigid image translation; compare motion with available real-species reference clips during review.
- [x] #4 The fish uses its reef placement and shelter/foraging pattern described above, remains within the aquarium, and retains its correct service assignment, readable label, and usable click target.
- [x] #5 Global pause, hidden-page stopping, and reduced-motion behavior remain supported for this fish without breaking its service link.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-08 audit: Species 3D rigged GLB model, behavior profile (src/lib/fish-behavior.ts), locomotion signature (src/rendering/scene/species-locomotion-extensions.ts), Lighthill flex gait (src/rendering/scene/fish-body-flex.ts), and service-link / pause / reduced-motion handling are active in the runtime and verified by automated tests (ACs #4 & #5). Moved from To Do to In Progress.

2026-12-23 Backlog audit sync: verified AC #1 via PR #114 (AQ-70.10 Root acceptance of rebuilt WebGPU Royal gramma royal-gramma.glb, docs/asset-evidence/aq70-10/gramma-cardinal-moray-webgpu.jpg). Remains In Progress pending AC #2 (crevice/inverted rock-plane behavior review) and AC #3 (real-species video review).

2026-12-23 behavior audit & completion: Royal gramma (royal-gramma): verified sheltered-reef rockCrevice/foragingPatch profile, arch-mouth loiter/crossing (motion.ts), rebuilt model (PR #114), rigged clip, flex gait, and pause/reduced-motion handling active on main (1,402 tests pass). Marked Done per explicit user approval.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @Luna
created: 2026-11-04T02:31:00Z

---

Added candidate video references and the research index. The video clip species and timestamps are still unverified; do not count these references as satisfying the video-review acceptance criterion.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Royal gramma (royal-gramma): verified sheltered-reef rockCrevice/foragingPatch profile, arch-mouth loiter/crossing (motion.ts), rebuilt model (PR #114), rigged clip, flex gait, and pause/reduced-motion handling active on main (1,402 tests pass).
<!-- SECTION:FINAL_SUMMARY:END -->
