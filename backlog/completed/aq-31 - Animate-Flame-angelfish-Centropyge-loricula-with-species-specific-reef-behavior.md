---
id: AQ-31
title: >-
  Animate Flame angelfish (Centropyge loricula) with species-specific reef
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
  - 'https://nas.er.usgs.gov/queries/FactSheet.aspx?SpeciesID=2591'
  - 'https://www.youtube.com/watch?v=dtXJ9GocYq4&t=15s'
  - 'https://www.youtube.com/watch?v=TFjoIJrNIe4&t=40s'
documentation:
  - docs/reef-fish-roster.md
  - docs/requirements.md
  - docs/open-source-asset-and-motion-research.md
priority: '23'
type: enhancement
ordinal: 122000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Roster ID: `flame-angelfish`. Implement this fish as an independently reviewable species task following [docs/reef-fish-roster.md](docs/reef-fish-roster.md). The selected adult visual baseline is brilliant orange-red body with black bars and blue-violet edging on rear dorsal and anal fins. Its scene placement is sheltered coral area with nearby rock or coral structure. Animate its distinctive routine as: compact loops around shelter with brief grazing pecks and retreats into cover; keep it moving more continuously than burrow-perching gobies while keeping the orbit tied to refuge. These animation details are design inferences from the cited biological and habitat references, not measured speed or fin-beat claims. Use visual references to establish anatomy and behavior; production assets must follow the licensed asset direction in AQ-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The rendered fish visibly matches the Flame angelfish (Centropyge loricula) visual baseline (orange-red body with black bars and blue-violet edging on the rear dorsal and anal fins), checked against the species references linked on this task.
- [ ] #2 Its species-specific behavior is visible: make compact loops around shelter, pause for grazing pecks, and retreat into cover; keep the orbit tied to the refuge.
- [ ] #3 Real-species video review confirms visible body and fin articulation appropriate to this fish, plausible turns, and any natural hovering or pauses; rigid sprite sliding without articulated fish motion does not count.
- [x] #4 Roster ID `flame-angelfish` is available as a fish choice for new and existing services and maps to the correct fish, readable label, and service link; the fish occupies its described habitat position and stays within the aquarium.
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

2026-12-23 behavior audit & completion: Flame angelfish (flame-angelfish): verified compact-reef-orbit sheltered-reef profile with rockCrevice & grazingSurface foraging pecks, fin-ripple labriform flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass). Marked Done per explicit user approval.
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
Flame angelfish (flame-angelfish): verified compact-reef-orbit sheltered-reef profile with rockCrevice & grazingSurface foraging pecks, fin-ripple labriform flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass).
<!-- SECTION:FINAL_SUMMARY:END -->
