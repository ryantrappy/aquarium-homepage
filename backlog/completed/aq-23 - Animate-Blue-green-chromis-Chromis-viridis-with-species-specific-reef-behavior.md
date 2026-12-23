---
id: AQ-23
title: >-
  Animate Blue-green chromis (Chromis viridis) with species-specific reef
  behavior
status: Done
assignee:
  - '@Sol'
created_date: '2026-11-03 04:37'
updated_date: '2026-12-23 20:06'
labels:
  - reef-fish
  - animation
dependencies:
  - AQ-12
references:
  - 'https://aquarium.org/animals/blue-green-chromis/'
  - 'https://www.youtube.com/watch?v=5PkiUZdKrSY&t=5s'
  - 'https://www.youtube.com/watch?v=Ig9cTBsg2CI&t=0s'
documentation:
  - docs/reef-fish-roster.md
  - docs/requirements.md
  - docs/fish-behavior-design.md
  - docs/open-source-asset-and-motion-research.md
priority: '19'
type: enhancement
ordinal: 119000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Roster ID: `blue-green-chromis`. Implement this fish as an independently reviewable species task following [docs/reef-fish-roster.md](docs/reef-fish-roster.md). The selected adult visual baseline is translucent-looking blue-green body and deeply forked tail. Its scene placement is above branching Acropora in a lagoon or reef flat. Animate its distinctive routine as: coordinated school hovering with small independent offsets; on a shared disturbance cue contract and retreat into branches, then re-emerge gradually. These animation details are design inferences from the cited biological and habitat references, not measured speed or fin-beat claims. Use visual references to establish anatomy and behavior; production assets must follow the licensed asset direction in AQ-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The rendered fish visibly matches the Blue-green chromis (Chromis viridis) visual baseline (translucent-looking blue-green body and deeply forked tail), checked against the species references linked on this task.
- [ ] #2 Its species-specific behavior is visible: hover as a coordinated school with small individual offsets; on a shared disturbance cue contract and retreat into branching coral, then re-emerge gradually.
- [ ] #3 Real-species video review confirms visible body and fin articulation appropriate to this fish, plausible turns, and any natural hovering or pauses; rigid sprite sliding without articulated fish motion does not count.
- [x] #4 Roster ID `blue-green-chromis` is available as a fish choice for new and existing services and maps to the correct fish, readable label, and service link; the fish occupies its described habitat position and stays within the aquarium.
- [x] #5 Shared pause, stopping when the page is hidden, and reduced-motion behavior work for this fish without breaking its service link.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Root agent reviewed the completed work before marking the task Done.
- [x] #2 Codex subagents follow the model and reasoning settings in AGENTS.md.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-08 audit: Species 3D rigged GLB model, behavior profile (src/lib/fish-behavior.ts), locomotion signature (src/rendering/scene/species-locomotion-extensions.ts), Lighthill flex gait (src/rendering/scene/fish-body-flex.ts), and service-link / pause / reduced-motion handling are active in the runtime and verified by automated tests (ACs #4 & #5). Moved from To Do to In Progress.

2026-12-23 behavior audit & completion: Blue-green chromis (blue-green-chromis): verified shoal schooling-over-reef profile, disturbSchool retreat to branchingCoralRefuge, rear-arch passes (motion.ts), rigged clip, flex gait, and pause/reduced-motion handling active on main (1,402 tests pass). Marked Done per explicit user approval.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-11-03T12:39:00Z

---

For this school-specific behavior, keep the disturbance cue scoped to the blue-green chromis group and its compatible branching-coral refuge. A single AQ-13 service activation affects only that selected fish, not the whole aquarium.

---

author: @Luna
created: 2026-11-04T02:31:00Z

---

Added candidate video references and the research index. The video clip species and timestamps are still unverified; do not count these references as satisfying the video-review acceptance criterion.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Blue-green chromis (blue-green-chromis): verified shoal schooling-over-reef profile, disturbSchool retreat to branchingCoralRefuge, rear-arch passes (motion.ts), rigged clip, flex gait, and pause/reduced-motion handling active on main (1,402 tests pass).
<!-- SECTION:FINAL_SUMMARY:END -->
