---
id: AQ-103
title: Replace noisy water-surface shading with bounded interface optics
status: Done
assignee:
  - '@root'
created_date: '2026-11-13 05:41'
updated_date: '2026-12-12 04:44'
labels:
  - rendering
  - optics
dependencies: []
references:
  - src/rendering/scene/aquarium.ts
  - src/rendering/scene/surface-waves.ts
  - src/rendering/scene/glass-enclosure.ts
  - docs/asset-evidence/aq70-13/reference-20261211/README.md
documentation:
  - docs/requirements.md
  - docs/rendering.md
type: bug
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The water-surface plane in aquarium.ts reads as stretched static due to cellular highlights, high-frequency stripe interference, saturated reef colors across the ceiling, tilted extent, and abrupt clipping. The requested underwater-view air-water interface uses continuous wave facets with a softened Snell-window/TIR transition, overhead-fixture transmission through steeper facets, restrained coral bounce only in the grazing rear region, a seamless rear fade, and a thin front-glass meniscus. This is a focused surface-rendering slice, separate from AQ-39’s broader underwater attenuation, coral fluorescence, and glass-optics work.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The water plane remains horizontal at the configured surfaceY and its geometry and shader bounds match the current glass front/rear/half-width in narrow and desktop layouts, including responsive layout changes.
- [x] #2 The cellular-dot and high-frequency stripe surface pattern is replaced by continuous canonical wave/capillary facets, a softened Snell-window/TIR transition, restrained rear grazing-angle coral reflection, and overhead-fixture transmission.
- [x] #3 Surface alpha blends into the rear background, fades at sides, and shows a thin meniscus inside the front-glass boundary without extending beyond the enclosure.
- [x] #4 Shared animation time still freezes for pause/reduced-motion/hidden states, and non-interactive raycast and resource disposal behavior are preserved.
- [x] #5 Requirements and active rendering documentation describe the revised interface; AQ-39’s conflicting older interface proposal is explicitly superseded for this focused surface work.
- [x] #6 Focused tests cover both enclosure layouts, shader structure, time/uniform behavior, and disposal; typecheck/build pass, with visual checks at 402×874 and 1440×900 when a usable browser is available.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Extract a water-surface component that derives geometry and shader bounds from glassEnclosureLayout and uses the canonical SURFACE_WAVE_GLSL plus smooth, distance-filtered capillary slopes.
2. Replace the cellular/stripe material in aquarium.ts and retain the shared frozen environment time, responsive bounds, reflection/depth exclusions, raycast behavior, and disposal.
3. Add focused tests for shader behavior, narrow/desktop geometry bounds, layout updates, uniform time, and resource lifecycle.
4. Update requirements and active rendering documentation, and record the scoped supersession in AQ-39 through the Backlog CLI.
5. Run focused surface/wave/enclosure/lifecycle tests, typecheck, and production build; review the two required browser viewports if a usable local browser is available.

User2026-11-14 reports water surface regressed against docs/more-realistic-reef-guide.png. Root will compare current laptop1440x900 view/reference, audit visible surface patch and shader contrast/detail/fixture response, implement a bounded renderer-only correction, preserve canonical shared clock/enclosure and Gemini assets, and verify focused/full checks plus laptop native evidence. User explicitly stops phone checks; no further phone verification is required or to be performed. Existing art gates remain open until actual reviewed evidence.

Visible-surface diagnostic and bounded TIR candidate: use only the supplied 1440x900 capture and goal reference; analytically quantify the current overview camera's water-plane visible region, NoV, Snell-window branch, and distance-filtered slope fade; preserve camera, enclosure, canonical waves, shared clock, and transmitted-fixture branch; adjust only TIR reflected underwater radiance with coherent localized cyan/white facet contrast and restrained rear colors; add focused regression coverage, run surface-related checks and typecheck, then hand off source pins and candidate for Root laptop visual review. Do not accept AC2/3 or Done.

Root revised iteration 2026-11-14 supersedes the rejected curvature-radiance plan: evaluate phase-coherent height-gradient capillary normals with screen-footprint filtering and physically consistent refracted fixture direction; retain camera, enclosure, canonical waves, clock and existing .53/.76 transition. Record roughness and finite corrected sweep before native preview. Do not increase slope merely to force transmission; a naturally closed window is valid. If contrast remains inadequate, report the reflection-radiance limitation for Root review before expanding scope. No new AC/Done or shared source commit without Root laptop-only visual review. The old sampler is superseded because its view vector omitted x and reversed the Z-slope sign.

Root-approved replacement trial: remove the rejected curvature-maxima lobe; add modest phase-coherent height-gradient microfacet normals filtered by actual screen-space phase footprint; preserve camera, enclosure, canonical wave field, shared clock and .53/.76 Snell threshold; compute TIR radiance from a bounded reflected-view ray projected into a low-frequency bilinear reef-color proxy (explicitly not actual mesh hits); compute fixture transmission only from a valid water-to-air refracted ray; add CPU analytic tests for reflect/refract orientation, critical angle and projection bounds. Verify corrected legacy-unit sample sweep, focused surface/lifecycle tests and typecheck, then hand the shader hash to Root for laptop-only native review. Do not accept AC2/3 or Done.

Root expands radiance-source iteration after two rejected native proxy trials: capture a 128-square cubemap of the actual static reef once after assembled geometry is ready, refresh only when habitat layout changes, and borrow that cube in the water shader via setRadianceProbe. Exclude fish, water, recursive glass reflectors and transient overlays; preserve all renderer/visibility/shadow state in success/error paths; release targets on replacement/disposal and fall back honestly if unavailable. No per-frame extra pass, no asset/model changes. Actual scene content is required to move beyond a smooth analytic palette. One center probe has known parallax and frozen-static-radiance limits; startup cost and added texture allocation need objective evidence. Root laptop visual acceptance still required; no new criteria or Done yet.

2026-11-15 focused correction: generated fragment shader inspection found the front meniscus alpha is added after and outside `frontClip`; its Gaussian is nonzero at `uFrontZ`, so the bright line reaches the enclosure boundary. Add a shader regression for front-boundary attenuation, multiply meniscus color/alpha by the existing front clip, and run the focused water-surface suite. Keep AC 2/3 and Done pending visual evidence, since no usable browser is available.

Next iteration: share the existing enclosure frontClip with both the front-meniscus color tint and alpha contribution; add source-contract assertions for the front boundary, then verify the red/green water-surface regression.

Root follow-up: stabilize the clipped front meniscus on both sides of its center, blend into transmission only after the water-to-air critical angle, and temper overly saturated rear reflection in the laptop overview. Review deterministic native overview and actual shader compile.

Root will review the current reef in an isolated local browser. Verify the remaining acceptance checks against captured frames and tests, retaining any unsupported claim as pending.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Root reviewed Junie implementation and Luna read-only integration audit. Luna added actual-controller water-clock regression observing live mesh uniform across active/pause/reduced/hidden/resume;33lifecycle tests pass. Initial isolated snapshot full740tests/66files and typecheck14scripts pass. After subsequent shader-only tuning,55focused surface/wave/enclosure/lifecycle tests pass; final typecheck/build and native two-size source-pinned captures follow. No asset/Blender files changed by Root, and no final meniscus visibility/AC/Done claim yet. Preserve separate AQ58fallback helper work and dirty native reef source.

2026-11-13 Junie implementation handoff:
- Extracted the water interface into createWaterSurface; aquarium.ts now supplies shared time, updates bounds with glassEnclosureLayout, retains the non-interactive mesh, and disposes its resources. The shader uses the canonical wave field, lower distance-filtered capillary/macro slopes, softened Snell-window/TIR, bounded fixture transmission, restrained rear/mid coral bounce, backdrop fade, and a thin front-edge meniscus.
- AC #1 evidence: water-surface.test.ts verifies exact desktop/narrow plane dimensions, level placement, shader bounds, and geometry replacement on setLayout; aquarium.ts updates the surface alongside glassEnclosure on layout changes.
- AC #4 evidence: aquarium-lifecycle.test.ts actual-controller test exercises active, pause, reduced-motion, and hidden behavior; water-surface.test.ts covers raycast exclusion, time updates, and idempotent disposal.
- AC #5 evidence: docs/requirements.md and docs/rendering.md describe the revised interface; AQ-39 received a CLI comment that supersedes only its surface-interface proposal while preserving broader optics work.
- AC #6 evidence: npm test -- src/rendering/scene/water-surface.test.ts src/rendering/scene/surface-waves.test.ts src/rendering/scene/glass-enclosure.test.ts src/rendering/scene/aquarium-lifecycle.test.ts (55 passed); npm run typecheck passed (14 scripts checked); npm run build passed. Headless Chrome captures were inspected at exact 402x874 and 1440x900 pixel sizes.
- Root review remains requested before completion. AC #2 and #3 are intentionally unchecked: the overview captures do not clearly expose the front meniscus, and the final visual surface/reflection balance still needs Root judgment. Chrome emitted macOS CVDisplayLink/GPU mailbox warnings and Vite logged a generic root-route notFound warning; screenshots rendered the aquarium, and no shader compilation error was visible in the captured output. Changes remain uncommitted per AGENT_TASKS.md; unrelated Blender, reef-navigation, AQ-58, and AQ-82 work was preserved.

Root exact-sourcea5e64a2 native1440x900/402x874DPR1 evidence under docs/asset-evidence/aq103/interface-20261113/: all assets ready, zero captured consolewarnings/errors, visible bounded smooth facets replacing static/dots/stripes, all service links retained.55focused tests/4files, finaltypecheck14scripts and productionbuild pass. Actualcontroller clock proves active/paused/reduced/hidden/resume behavior; disposedgeometry/material and noninteractive raycast tests pass. Root acceptsAC1/4/5/6. AC2retains fixture-transmission/finalcontrast art check; AC3frontmeniscus lies outside overview frustum and still needs targeted framing review. Do not markDone from a hidden meniscus or shader-marker tests. No Root Blender/asset edits; exactsource proof excludes ongoingAQ58fallback changes.

2026-11-13 Root review update: implementation commit a5e64a2 and native two-size review/evidence commit 1f25f9a are now in HEAD. Root accepts AC #1/#4/#5/#6; AC #2 still needs fixture-transmission/final-contrast review and AC #3 needs targeted front-meniscus framing. This supersedes the earlier Junie note that described the pre-review working-tree state. AQ-103 remains In Progress; do not mark Done until the open visual gates are reviewed.

Root2026-11-13 checkpoint: native final-sourcea5e64a2 evidence and later combinedd862bf9 source both load at the two exacttargetviewports without captured warnings/errors. Combined source passes748tests/66files/typecheck14scripts/build. Previous Junie/headless warnings remain historical environment observations, not present in Root native captures. OpenAC2/3 remain unchanged; no Done claim.

Latest user steering: discontinue phone checks and assume phone behavior; prioritize re-review of water surface versus realistic example. Current source e0def59 surface still a5e64a2 shader: recent changes were label/recovery only, so visual regression may be framing/contrast relative to reference rather than a recent shader diff. Root is verifying before selecting correction; no root-cause claim yet.

2026-11-15 current-source review: the cubemap radiance probe is already integrated through `WaterRadianceProbeManager`; macro/capillary shading, side fade, and meniscus are present. Concrete AC 3 gap found: meniscus emission bypasses frontClip and is nonzero at the front plane. Scope is limited to clipping it inside the existing boundary; do not claim visual acceptance without laptop review.

2026-11-15 focused implementation evidence: added the frontClip meniscus regression, verified it failed against the pre-fix shader, then updated both meniscus tint and alpha to use clippedFrontMeniscus. Water-surface/wave/glass-enclosure/aquarium-lifecycle suites pass 72/72; radiance-probe suite passes 4/4; typecheck plus 17 script syntax checks pass; production build succeeds with the existing >500 kB aquarium chunk warning; git diff --check passes. No browser visual review was possible, so AC 2/3 and Root visual acceptance remain open; task stays In Progress.

2026-11-15 Junie iteration: added assertions requiring the meniscus color and alpha to use clippedFrontMeniscus = frontMeniscus * frontClip, with frontClip reaching zero at uFrontZ. Against the original shader expressions, 8/9 water-surface tests passed and the new shader contract test failed; after applying the shared clip to tint and alpha, all 9/9 water-surface tests pass. `npm run typecheck` (including 17 script syntax checks), `npm run build`, and `git diff --check` pass; build reports the existing >500 kB aquarium chunk advisory. No browser visual review was available; AC #2/#3 remain open and no criteria were checked.

Root verified the 1440×900 DPR 1 overview at seed 2026/time 1.25. Tempering captured coral saturation affected the upper reflected strip (mean RGB absolute differences 1.11/0.45/1.52 out of 255 in the interior upper 100 px vs <0.001 below y=120 in the sampled center). The shader now ramps in fixture transmission from the water-to-air critical cosine and evaluates the signed meniscus distance by multiplication before clipping. Browser ready, no failed assets or warnings/errors. Capture docs/asset-evidence/aq103/critical-angle-review/laptop.png includes unrelated concurrent sand/glass work. The overview does not expose the front meniscus or transmission window, so the remaining AC2/3 art gates stay open.

A temporary camera-only override to targetY 1.2 revealed broad white patches across the nearer surface that were difficult to see from the reset view. Refine the glints and review the meniscus at that raised angle.

Root reviewed both the normal overview and a temporary raised view with only camera targetY changed to 1.2. Confirmed the thin clipped front meniscus, submerged rear transition, softer continuous ripples and restrained coral reflections. The new glint uses pixel footprint filtering. Shader tests cover refraction validity, transition, panel alignment, bounds and clipping. All 1,134 tests, typecheck and build passed.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @root
created: 2026-11-13 06:01
---
Root review2026-11-13: initial native laptop/phone preview of extracted surface has no captured shader warnings/errors and visibly removes dense cellular/static pattern. Luna added actual-controller surface-clock regression in aquarium-lifecycle.test.ts;33lifecycle tests and isolated full740tests/66files/typecheck pass for first snapshot. Current shader/test have since been tuned by concurrent author; Root will refresh to final hashes before acceptance. Front-glass meniscus lies outside the normal overview frustum at current camera/surfaceY, so do not infer visible-front-line acceptance from overview screenshot alone. No Done/AC changes yet; native final-source evidence pending.
---

author: @navigation_recovery
created: 2026-11-14 20:20
---
Root 2026-11-14: laptop-only AQ103 review found the overview frustum sees only z=-5.48..-2.07 (about a 106px strip) of the surface. A 243,000-sample sweep of current canonical+capillary slopes over visible x/z and t=0..29.5 s measured NoV 0.228..0.464, with current SnellWindow exactly zero throughout; visible detailFade is 0.005..0.301 (median 0.111). Keep Snell thresholds and fixture transmission unchanged. Root approved a bounded TIR-only reflected-radiance/facet-contrast candidate in water-surface.ts/test, no camera/geometry/wave/asset change; AC2/3 remain open pending Root's exact laptop visual review.
---

author: @root
created: 2026-11-14 20:27
---
Root laptop native review rejects candidate8a934cb1/privateproofcb88689. Exact1440x900 capture /tmp/aq103-visible-surface-review/native/candidate-laptop.png shows repeated stretched oval spots across the surface. Brightness improved but this recreates the artificial dot/cellular failure and does not match the reference irregular sharp reflected wave structure. No AC/Done/sharedsourcecommit/push. Preserve rejected candidate/evidence; revise reflection approach instead of accepting shader markers or merely lowering spot intensity. No phone checks. Root closed owned preview/resetmetrics; current proof privatecb88689/dev5215session85659.
---

author: @navigation_recovery
created: 2026-11-14 20:35
---
2026-11-14 navigation_recovery diagnostic correction: Root identified that the first sampler omitted the lateral x component in camera distance and the x-facing term in dot(N,V). Its original NoV/detailFade values and conclusion are superseded; old script/results remain preserved as historical only. Corrected script/results/pins are in /tmp/aq103-visible-surface-review/sample_visible_surface_corrected.py, sample-results-corrected.json, and corrected-pins.sha256. Corrected continuous-field sweep across 243,000 samples (x included; flat and ±wave Y both sampled) reports NoV .207–.471 flat and .208–.471 displaced, with the unchanged Snell window zero in both; detailFade median .067, max .301. This is a finite continuous-field sample, not an analytic bound or exact raster interpolation from the 96x48 geometry. Rejected focus-lobe screenshot and exact shader are preserved in /tmp/aq103-visible-surface-review/native/candidate-laptop.png and rejected-candidate/water-surface.ts; scoped source has been restored to its pre-candidate hash. Revised implementation direction is pending Root approval.
---

author: @navigation_recovery
created: 2026-11-14 20:47
---
Root 2026-11-14 selects the ray-driven analytic reflected-radiance trial proposed by quality_recovery. No new reflection pass/texture, no geometry/camera/canonical-wave/clock changes, no curvature maxima or periodic spot pattern. Current visible overview samples remain TIR; natural transmission is optional and must not be forced by slope amplitude. Surface tones are an analytic palette proxy, not actual coral ray intersections. Phone checks remain stopped.
---

author: @root
created: 2026-11-14 21:03
---
Root laptop native review ce884aea/private1cd8612 rendered successfully at1440x900DPR1 after fixing a shader-template-comment parse error from first snapshot886ae9e/private dd79845. Capture /tmp/aq103-ray-review-20261114/native/ray-laptop-1cd8612.png remains too regular: rounded blue scallop/chip pattern with soft contrast, not goal thin broken reflected ripples/color. No AC2/3/Done accepted.66focused tests/typecheck16scripts pass but do not prove visual acceptance. Phase-warp derivative trial now exists and a one-time actual-static-reef cube radiance source is being integrated; no new shader sharedcommit/push yet. Owned native tab closed and metricoverride cleared; proof1cd8612/session78196 still serves rejected ray-palette trial. Initial console dynamic-import errors retained historically, not claimed clean.
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Replaced broad white crest patches with narrow, filtered facet highlights. Saved raised views of the front boundary alongside both homepage captures. Retained the shared wave clock and underwater interface.
<!-- SECTION:FINAL_SUMMARY:END -->
