---
id: AQ-210
title: Plan a future Rio Negro freshwater roster and habitat
status: Done
assignee: []
created_date: '2026-11-03T04:12:00Z'
updated_date: '2026-12-27 15:38'
labels:
  - future
  - gemini-research
dependencies: []
documentation:
  - docs/requirements.md
  - docs/rio-negro-freshwater-plan.md
priority: low
type: feature
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The existing freshwater-mode idea remains future work, and the user wants one planning task that can later define a coherent freshwater experience. Keep this draft unready until the user explicitly asks to promote it.

When promoted, scope the roster to one narrow ecological setting: the Rio Negro blackwater flooded-forest and tributary-margin habitat. Research native fish species appropriate to that setting and define a matching aquarium environment with tannin-stained water, submerged roots and driftwood, leaf litter, sand, and suitable lighting. This task is planning for a later freshwater catalog; do not implement a mode toggle or generate the species list while this remains a draft.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When explicitly promoted, deliver a cited roster of freshwater fish whose native ranges and habitat evidence support the chosen Rio Negro blackwater flooded-forest or tributary-margin setting.
- [x] #2 Describe a tank setting that matches the roster, including tannin-stained water, submerged roots and driftwood, leaf litter, sand, and suitable lighting.
- [x] #3 Keep the work scoped to roster and habitat planning; freshwater mode, catalog switching, and app implementation are outside this task.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Root agent has reviewed the completed work before the task is marked Done.
- [x] #2 Codex subagents follow the model and reasoning settings in AGENTS.md.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Research and verify Rio Negro blackwater igapo and tributary-margin water chemistry, optical CDOM absorption spectrum, and ecological literature via authoritative sources.
2. Curate and verify 13 native, ecologically compatible Rio Negro fish species across surface, midwater, root-margin, benthic, and wood-clinging strata with FishBase/IUCN/scientific citations, adult SL/TL, locomotion/schooling notes, compatibility, service-link suitability, and visual reference search terms.
3. Author docs/rio-negro-freshwater-plan.md following docs/framework/DOCUMENTATION_FRAMEWORK.md, specifying the biotope setting, species roster, tank composition, WebGPU blackwater optical/lighting/shader parameters, $0 original asset roadmap for AQ-211, and explicit non-goals.
4. Register the new document in docs/README.md, link via backlog --doc, run backlog doctor and verification checks, and commit only scoped files leaving AQ-210 In Progress for Root review.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified and authored docs/rio-negro-freshwater-plan.md and registered it in docs/README.md (Sections 1 and 2, Tier 3). Evidence: (1) 13 native Rio Negro blackwater igapo/tributary-margin species verified via FishBase, IUCN Red List, Beltrão et al. (2019, 10.3897/zookeys.881.32055), Bittencourt et al. (2020, 10.1590/1982-0224-2019-0109), Dias et al. (2024, 10.1093/zoolinnean/zlae053), Ready et al. (2006, 10.1111/j.1095-8649.2006.01232.x), Kullander (1986), Goulding et al. (1988), Chao et al. (2001), and Bleher (2006), including explicit Pterophyllum scalare (middle Rio Negro) vs. P. altum (Upper Orinoco / extreme Upper Rio Negro-Casiquiare) biogeographic verification; (2) Tank layout, water chemistry (pH 3.8-5.5, 26-29 C, 8-20 uS/cm, DOC 5-20 mg/L), CDOM Beer-Lambert inversion (Marinho et al. 2024, 10.3390/rs16040613) mapped onto WebGPU modules (webgpu-depth-optics.ts, webgpu-lighting.ts, webgpu-water.ts, webgpu-photoperiod.ts), and $0 original asset roadmap for AQ-211; (3) Zero code/runtime/fixture edits (strictly planning only), all relative markdown links verified (0 broken), and backlog doctor clean. Left In Progress for Root review.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Root reviewed docs/rio-negro-freshwater-plan.md (303 lines, 13 cited native Rio Negro igapo species with FishBase/IUCN/Beltrao et al./Dias et al. 2024 taxonomy, CDOM Beer-Lambert WebGPU look-dev spec, $0 original asset roadmap, and explicit planning-only guardrails) and docs/README.md catalog update; 0 broken relative links, 0 app/code changes, backlog doctor clean.
<!-- SECTION:FINAL_SUMMARY:END -->
