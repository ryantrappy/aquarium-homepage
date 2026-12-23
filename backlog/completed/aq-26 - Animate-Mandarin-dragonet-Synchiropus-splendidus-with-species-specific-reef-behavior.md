---
id: AQ-26
title: >-
  Animate Mandarin dragonet (Synchiropus splendidus) with species-specific reef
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
  - 'https://aquarium.org/animals/mandarin-goby/'
  - >-
    https://ornamentalfish.org/what-we-do/advice-information/care-sheets/caresheets-marine-fish/how-to-look-after-dragonets-mandarin-fish/
  - 'https://www.youtube.com/watch?v=cmNfqfEgsWo&t=0s'
documentation:
  - docs/reef-fish-roster.md
  - docs/requirements.md
  - docs/open-source-asset-and-motion-research.md
priority: '29'
type: enhancement
ordinal: 128000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Roster ID: `mandarin-dragonet`. Implement this fish as an independently reviewable species task following [docs/reef-fish-roster.md](docs/reef-fish-roster.md). The selected adult visual baseline is adult orange body with curved green and blue bands outlined in black and blue-edged fins; use a male with elongated first dorsal ray as the default baseline. Its scene placement is close to sand, rubble, and rock crevices on a shallow reef. Animate its distinctive routine as: short stop-start advances between foraging points with frequent pauses and pecks; treat the male fin-extended courtship dance as a separate occasional behavior. These animation details are design inferences from the cited biological and habitat references, not measured speed or fin-beat claims. Use visual references to establish anatomy and behavior; production assets must follow the licensed asset direction in AQ-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The rendered fish visibly matches the Mandarin dragonet (Synchiropus splendidus) visual baseline (adult orange body with curved green and blue bands outlined in black and blue-edged fins; use the male elongated first dorsal ray baseline), checked against the species references linked on this task.
- [ ] #2 Its species-specific behavior is visible: move close to the substrate in short stop-start advances between foraging points, pausing to peck; treat the male fin-extended courtship dance as a separate occasional behavior.
- [ ] #3 Real-species video review confirms visible body and fin articulation appropriate to this fish, plausible turns, and any natural hovering or pauses; rigid sprite sliding without articulated fish motion does not count.
- [x] #4 Roster ID `mandarin-dragonet` is available as a fish choice for new and existing services and maps to the correct fish, readable label, and service link; the fish occupies its described habitat position and stays within the aquarium.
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

2026-12-23 behavior audit & completion: Mandarin dragonet (mandarin-dragonet): verified substrate-foraging stop-start profile, substrate-grazing-forage anchor interaction, benthic_percher flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass). Marked Done per explicit user approval.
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
Mandarin dragonet (mandarin-dragonet): verified substrate-foraging stop-start profile, substrate-grazing-forage anchor interaction, benthic_percher flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass).
<!-- SECTION:FINAL_SUMMARY:END -->
