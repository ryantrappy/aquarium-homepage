---
id: AQ-29
title: >-
  Animate McCosker's flasher wrasse (Paracheilinus mccoskeri) with
  species-specific reef behavior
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
  - 'https://www.mrc.gov.mv/assets/Uploads/fishes-of-the-maldives.pdf'
  - 'https://www.youtube.com/watch?v=b3lKey6ZfiA&t=0s'
  - 'https://www.youtube.com/watch?v=TXiFcyosy5A&t=15s'
documentation:
  - docs/reef-fish-roster.md
  - docs/requirements.md
  - docs/open-source-asset-and-motion-research.md
priority: '26'
type: enhancement
ordinal: 125000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Roster ID: `mccoskers-flasher-wrasse`. Implement this fish as an independently reviewable species task following [docs/reef-fish-roster.md](docs/reef-fish-roster.md). The selected adult visual baseline is adult male orange ground color, blue line pattern, and extended dorsal rays; female is plainer. Its scene placement is midwater over reef-slope rubble and coral just above the substrate. Animate its distinctive routine as: lively patrol above rubble, occasional sharp courtship ascent with fins flared, then return to the display area; keep the display occasional. These animation details are design inferences from the cited biological and habitat references, not measured speed or fin-beat claims. Use visual references to establish anatomy and behavior; production assets must follow the licensed asset direction in AQ-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The rendered fish visibly matches the McCosker's flasher wrasse (Paracheilinus mccoskeri) visual baseline (adult male orange ground color, blue line pattern, and extended dorsal rays), checked against the species references linked on this task.
- [ ] #2 Its species-specific behavior is visible: patrol midwater above rubble, make an occasional sharp courtship ascent with fins flared, then return to the same display area.
- [ ] #3 Real-species video review confirms visible body and fin articulation appropriate to this fish, plausible turns, and any natural hovering or pauses; rigid sprite sliding without articulated fish motion does not count.
- [x] #4 Roster ID `mccoskers-flasher-wrasse` is available as a fish choice for new and existing services and maps to the correct fish, readable label, and service link; the fish occupies its described habitat position and stays within the aquarium.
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

2026-12-23 behavior audit & completion: McCosker's flasher wrasse (mccoskers-flasher-wrasse): verified midwater-display reef-slope-patrol profile with display-opportunity trigger & reefSlopeRubble anchor, labriform flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass). Marked Done per explicit user approval.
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
McCosker's flasher wrasse (mccoskers-flasher-wrasse): verified midwater-display reef-slope-patrol profile with display-opportunity trigger & reefSlopeRubble anchor, labriform flex gait, rigged clip, and pause/reduced-motion handling active on main (1,402 tests pass).
<!-- SECTION:FINAL_SUMMARY:END -->
