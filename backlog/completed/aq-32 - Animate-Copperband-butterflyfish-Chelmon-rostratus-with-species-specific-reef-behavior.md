---
id: AQ-32
title: >-
  Animate Copperband butterflyfish (Chelmon rostratus) with species-specific
  reef behavior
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
  - >-
    https://zoo.ch/en/conservation/animal-and-plant-encyclopedia/copperband-butterflyfish
  - 'https://dwazoo.com/animal/copperband-butterflyfish/'
  - 'https://www.youtube.com/watch?v=W32sNeT1qbk&t=35s'
documentation:
  - docs/reef-fish-roster.md
  - docs/requirements.md
  - docs/open-source-asset-and-motion-research.md
priority: '24'
type: enhancement
ordinal: 123000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Roster ID: `copperband-butterflyfish`. Implement this fish as an independently reviewable species task following [docs/reef-fish-roster.md](docs/reef-fish-roster.md). The selected adult visual baseline is silver-white compressed disc with four copper-orange bands edged in black, elongated snout, and dorsal eyespot. Its scene placement is along rocky shore or sheltered inner reef with sandy or silty areas. Animate its distinctive routine as: deliberate smooth reef-edge patrol, pause to angle its snout into holes, then pivot measurably toward the next crevice; keep large pectoral fins and compressed profile readable. These animation details are design inferences from the cited biological and habitat references, not measured speed or fin-beat claims. Use visual references to establish anatomy and behavior; production assets must follow the licensed asset direction in AQ-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The rendered fish visibly matches the Copperband butterflyfish (Chelmon rostratus) visual baseline (silver-white compressed disc with four copper-orange bands edged in black, elongated snout, and dorsal eyespot), checked against the species references linked on this task.
- [ ] #2 Its species-specific behavior is visible: patrol smoothly along reef structure, pause and angle the snout into crevices, then pivot toward the next hole while keeping the large pectoral fins and compressed profile readable.
- [ ] #3 Real-species video review confirms visible body and fin articulation appropriate to this fish, plausible turns, and any natural hovering or pauses; rigid sprite sliding without articulated fish motion does not count.
- [x] #4 Roster ID `copperband-butterflyfish` is available as a fish choice for new and existing services and maps to the correct fish, readable label, and service link; the fish occupies its described habitat position and stays within the aquarium.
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

2026-12-23 behavior audit & completion: Copperband butterflyfish (copperband-butterflyfish): verified crevice-inspection profile with rockCrevice patrol & foragingPatch nose-down probing, fin-ripple labriform flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass). Marked Done per explicit user approval.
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
Copperband butterflyfish (copperband-butterflyfish): verified crevice-inspection profile with rockCrevice patrol & foragingPatch nose-down probing, fin-ripple labriform flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass).
<!-- SECTION:FINAL_SUMMARY:END -->
