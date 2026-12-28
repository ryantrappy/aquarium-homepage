# Agent Documentation Catalog & Knowledge Hub

<!-- AGENT_DOC_METADATA
Category: Governance / Hub
Status: Canonical / Active
Authority: Binding Single Source of Documentation Truth
Backlog: AQ-212, AQ-210, AQ-187, AQ-166, AQ-150, AQ-82.1, AQ-70.11.9, AQ-70.11.8, AQ-70.11.10, AQ-70.11.1, AQ-70.11.2, AQ-70.11.3, AQ-70.6.1, AQ-70.6.2, AQ-149, AQ-148, AQ-147, AQ-146, AQ-145, AQ-144, AQ-143, AQ-142, AQ-141, AQ-140, AQ-139, AQ-138, AQ-137, AQ-136, AQ-135, AQ-134, AQ-133, AQ-132, AQ-131, AQ-130, AQ-129, AQ-128, AQ-127, AQ-126, AQ-125, AQ-124, AQ-123, AQ-122, AQ-61, AQ-63, AQ-65, AQ-66, AQ-64, AQ-53, AQ-60, AQ-70.11, AQ-106
Owner: @documentation
Updated: 2026-12-28
Upstream: AGENTS.md, AGENT_TASKS.md, docs/requirements.md, docs/framework/DOCUMENTATION_FRAMEWORK.md
Downstream: All repository documentation and active agent workflows
-->

> [!IMPORTANT]
> **Single Source of Truth for Autonomous AI Agents**  
> This directory (`docs/`) contains all architectural specifications, biological asset contracts, behavioral state machines, verification evidence, and operational runbooks for the `aquarium-homepage` project.  
> **Incoming agents MUST consult this hub before making implementation decisions or creating new documents.**  
> For the mandatory documentation operating standard and contribution protocol, see [`docs/framework/DOCUMENTATION_FRAMEWORK.md`](framework/DOCUMENTATION_FRAMEWORK.md).

---

[AQ-87 front-water fallback review](asset-evidence/aq87/front-cutoff-20261115/README.md) records the bounded default-spawn repair and remaining full-roster gates.

[AQ-107 Root refinement acceptance](asset-evidence/aq107/root-review-20261115/README.md) records the accepted original-recipe contour refinement, native comparisons, actual runtime picking and source-pinned checks.

[AQ-107 rejected remesh evidence](asset-evidence/aq107/rejected-remesh-20261114/README.md) records the native visual failure of the first connected-domain refinement; AQ-107 remains open.

## 1. Quick Topic & Subsystem Lookup

Find the authoritative documents for your task area:

| Subsystem / Topic | Primary Canonical Spec | Supporting Plans & Research | Validation & Evidence |
|---|---|---|---|
| **Primary Requirements & Scope** | [`requirements.md`](requirements.md), [showcase v1 scope](showcase-v1-finalization.md) | [`design-principles.md`](design-principles.md) | [`agent-change-audit.md`](agent-change-audit.md) |
| **3D Rendering & Scene** | [`rendering.md`](rendering.md), [performance budgets](photorealism-budgets.md), [hammer tissue](asset-evidence/reef-hammer-20261214/README.md), [overhead lighting](asset-evidence/reef-led-20261213/README.md), [WebGPU comparison](asset-evidence/reef-webgpu-20261213/README.md) | [`rendering-research-history.md`](rendering-research-history.md), [`baked-lighting-spike.md`](baked-lighting-spike.md) | [`asset-pipeline-proof.md`](asset-pipeline-proof.md), [candidate donor provenance](asset-evidence/aq12/splat-candidate-provenance.json), [AQ-59 runtime material review](asset-evidence/aq59/runtime-20261112/review.json), [AQ-76 native runtime comparison](asset-evidence/aq76/native-20261112/review.json), [AQ-76 recovery policy](asset-evidence/aq76/recovery-20261114/README.md), [repeatable look-dev baseline](asset-evidence/aq70-2/baseline-before/review.json), [AQ-70.12 sand functional proof](asset-evidence/aq70-12/functional-review.json), [reef realism and Max performance](asset-evidence/reef-realism-20261212/README.md), [Schooling fish fin lighting](asset-evidence/aq70-8/schooling-fin-light-20261127/README.md), [Coral companions](asset-evidence/aq70-11/companion-colonies-20261127/README.md), [Lower right reef](asset-evidence/aq70-13/lower-right-20261127/README.md), [Current glass review](asset-evidence/aq102/current-enclosure-20261127/README.md), [Xenia tissue colors](asset-evidence/aq88/xenia-20261127/README.md) |
| **Fish Motion & Biomechanics** | [`fish-turning-and-maneuvering-plan.md`](fish-turning-and-maneuvering-plan.md) | [`sketchfab-motion-review.md`](sketchfab-motion-review.md), [`mesh2motion-review.md`](mesh2motion-review.md) | [`asset-evidence/fish-rig-inventory.md`](asset-evidence/fish-rig-inventory.md)  [AQ-58 reset proof](asset-evidence/aq58/fish-player-review.json) |
| **Fish Behavior & AI Runtime** | [`behavior-runtime-contract.md`](behavior-runtime-contract.md) | [`fish-behavior-design.md`](fish-behavior-design.md), [`reef-fish-roster.md`](reef-fish-roster.md) | [AQ-41 controller CPU samples](asset-evidence/aq41/current-controller-benchmark.json), `src/simulation/behavior-runtime.test.ts`, [AQ-105 mounted hosting](asset-evidence/aq105/README.md), [final two-size review](asset-evidence/aq105/final-4df19de/README.md)  [AQ-64 state preservation](asset-evidence/aq64/review.json) |
| **Reef Navigation & Habitat** | [`habitat-navigation-core-contract.md`](habitat-navigation-core-contract.md) | [`modular-coral-and-live-rock-spec.md`](modular-coral-and-live-rock-spec.md) | `src/simulation/habitat-navigation.test.ts`, [AQ-104 final distribution review](asset-evidence/aq104/current-604c8aa/README.md), [Reef Fresh clownfish access](asset-evidence/reef-coral-tissue-20261216/README.md#clownfish-access), [clownfish host approach](asset-evidence/aq82/clownfish-host-20261129/README.md) |
| **3D Collision & Geometry** | [`asset-evidence/aq58/3d-collision-review.md`](asset-evidence/aq58/3d-collision-review.md) | [`asset-evidence/aq58/README.md`](asset-evidence/aq58/README.md) | [`asset-evidence/aq58/`](asset-evidence/aq58/) |
| **Biological Asset Pipeline** | [`asset-contract.md`](asset-contract.md) | [`open-source-asset-and-motion-research.md`](open-source-asset-and-motion-research.md) | [`asset-pipeline-proof.md`](asset-pipeline-proof.md), [`asset-evidence/aq57/`](asset-evidence/aq57/), [Fin repair and Yellow Tang comparison](asset-evidence/aq119/README.md) |
| **Fish Roster & Adult Scaling** | [`fish-scale-reference.md`](fish-scale-reference.md) | [`reef-fish-roster.md`](reef-fish-roster.md), [`rio-negro-freshwater-plan.md`](rio-negro-freshwater-plan.md) | `src/rendering/scene/fish-scale.test.ts`, [AQ-60 initial spread proof](asset-evidence/aq60/spawn-review.json) |
| **Future Freshwater Habitat** | [`rio-negro-freshwater-plan.md`](rio-negro-freshwater-plan.md) | [`requirements.md`](requirements.md), [`reef-fish-roster.md`](reef-fish-roster.md) | Backlog `AQ-210` (plan) → `AQ-211` (implementation) |
| **Modular Corals & Rock Sockets**| [`modular-coral-and-live-rock-spec.md`](modular-coral-and-live-rock-spec.md)| [Blender coral modeling plan](coral-blender-modeling-plan.md), [`socket-verification.md`](socket-verification.md) | [Reef Fresh tissue and host](asset-evidence/reef-coral-tissue-20261216/README.md), [Montipora comparison](asset-evidence/aq70-11/montipora-shelves-20261202/README.md), [Torch and Acropora comparison](asset-evidence/aq70-11/torch-and-crests-20261202/README.md), [`asset-evidence/aq52-left-socket-report.json`](asset-evidence/aq52-left-socket-report.json), [AQ-53 mask runtime proof](asset-evidence/aq53/review.json), [AQ-42 displaced bounds](asset-evidence/aq42/displacement-bounds-review.json) |
| **2D Thumbnails & Cutouts** | [`fish-assets.md`](fish-assets.md) | [`fish-art-provenance.json`](fish-art-provenance.json) | `public/fish-art-provenance.json`  [AQ-66 thumbnail proof](asset-evidence/aq66/review.json) |
| **Homelab Services & Links** | [`service-mapping-review.md`](service-mapping-review.md) | [`requirements.md`](requirements.md) | Backlog `AQ-8` / `AQ-56` |
| **Read-Only Telemetry (Hardware)**| [`network-traffic-source.md`](network-traffic-source.md) | Server endpoints (`src/routes/api/telemetry/`) | `src/server/disk-capacity-math.test.ts`, [AQ-15 live CPU reader review](asset-evidence/aq15/root-review-20261114/README.md) |
| **Ambient Motion & Lighting** | [`rendering.md`](rendering.md) | [`requirements.md`](requirements.md) | [Waterline comparison](asset-evidence/aq150/README.md), [AQ-14.2/AQ-70.6 Root visual review](asset-evidence/aq14-2/root-visual-review.json) |
| **Accessibility & Controls** | [`accessibility-audit.md`](accessibility-audit.md) | [`design-principles.md`](design-principles.md) | Backlog `AQ-6` / `AQ-50`, [AQ-89 final caption review](asset-evidence/aq89/native-e0def59/README.md), [AQ-63 interaction proof](asset-evidence/aq63/review.json), [AQ-70.14 caption/access proof](asset-evidence/aq70-14/review.json) |
| **Deployment & Production** | [`deployment.md`](deployment.md), [External sharing](external-sharing.md) | [`deployment-2.md`](archive/deployment-2.md) *(Historical)* | Docker / Node 24 on `trappserv.er` |
| **Documentation Standards** | [`framework/DOCUMENTATION_FRAMEWORK.md`](framework/DOCUMENTATION_FRAMEWORK.md)| [`framework/TEMPLATE.md`](framework/TEMPLATE.md) | Backlog `AQ-61` |

---

## 2. Master Document Directory

Directory of project documentation and verification evidence:

### Tier 1: Core Governance & Active Checkpoints (Binding)
| Document | Status | Authority | Scope / Purpose |
|---|---|---|---|
| [Showcase v1 finalization](showcase-v1-finalization.md) | **Active** | Binding user scope; Backlog acceptance | Fixed 20-task showcase scope: 19 existing In Progress tasks plus AQ-108; Root review and rolling PR delivery. |
| [`requirements.md`](requirements.md) | **Canonical** | Binding | Core product vision: photorealistic reef tank, realistic swimming, homelab links, dual viewports. |
| [`design-principles.md`](design-principles.md) | **Canonical** | Binding | Aquarium-first aesthetic, unobtrusive UI, $0 asset policy, and the scoped AQ-106 cave resident. |
| [`framework/DOCUMENTATION_FRAMEWORK.md`](framework/DOCUMENTATION_FRAMEWORK.md) | **Canonical** | Binding | Mandatory documentation specification, authority hierarchy, header schema, and agent protocols. |
| [`framework/TEMPLATE.md`](framework/TEMPLATE.md) | **Active** | Operational | Drop-in template for creating new compliant agent documentation. |

---

### Tier 2: Canonical Technical Specifications & Contracts (Binding)
| Document | Status | Authority | Backlog | Scope / Purpose |
|---|---|---|---|---|
| [`asset-contract.md`](asset-contract.md) | **Canonical** | Binding | `AQ-40` | Canonical coordinate convention (+Y up, +Z forward, fish head -X), meter scale, `COLOR_0` raw linear masks. |
| [Performance and delivery budgets](photorealism-budgets.md) | **Active** | Binding | `AQ-70.3`, `AQ-76`, `AQ-106` | Frame/asset/scene caps, a hash-scoped supplied-moray PNG exception, and distinct quality-recovery policy; historical totals are dated measurements. |
| [`modular-coral-and-live-rock-spec.md`](modular-coral-and-live-rock-spec.md) | **Canonical** | Binding | `AQ-59`, `AQ-70.11`, `AQ-70.13` | Technical specification for 8 modular coral archetypes and 2 live-rock foundations (left cave, right shelf). |
| [`behavior-runtime-contract.md`](behavior-runtime-contract.md) | **Canonical** | Binding | `AQ-44` | Engine-independent behavior state machine (swim, hover, dart, feed, rest, school, avoid, burst). |
| [`habitat-navigation-core-contract.md`](habitat-navigation-core-contract.md) | **Canonical** | Binding | `AQ-45` | Navigation contracts: spatial zones (open water, crevice, cave, substrate), waypoint steering, boundary clamps. |
| [`fish-scale-reference.md`](fish-scale-reference.md) | **Canonical** | Binding | `AQ-60`, `AQ-106` | Biological references and render targets for 16 standard reef fish plus the AQ-106 partial moray service species (parsed by `fish-scale.test.ts`). |
| [`fish-behavior-design.md`](fish-behavior-design.md) | **Canonical** | Binding | `AQ-35`, `AQ-106` | Standard species behavior profiles plus the constrained fixed-cave moray service exception. |
| [`reef-fish-roster.md`](reef-fish-roster.md) | **Canonical** | Binding | `AQ-35`, `AQ-106` | Biological index of the 16 standard reef-fish targets plus the AQ-106 fixed-cave moray service extension. |

---

### Tier 3: Architecture & Implementation Plans (Active)
| Document | Status | Authority | Backlog | Scope / Purpose |
|---|---|---|---|---|
| [`rendering.md`](rendering.md) | **Active** | Active | `AQ-5`, `AQ-38`, `AQ-148`, `AQ-149` | Three.js rendering architecture, multi-engine study summary, shader passes, performance constraints. |
| [Coral Blender modeling plan](coral-blender-modeling-plan.md) | **Active** | Operational | `AQ-70.11` | Reference-led colony revisions, starting with the left flowing torch. |
| [`fish-turning-and-maneuvering-plan.md`](fish-turning-and-maneuvering-plan.md) | **Active** | Active | `AQ-49` | Biomechanical turning mathematics: Hermite spline spine bending, roll banking, pectoral fin modulation. |
| [`rio-negro-freshwater-plan.md`](rio-negro-freshwater-plan.md) | **Active** | Active | `AQ-210`, `AQ-211` | Future Rio Negro blackwater *igapó* freshwater plan: cited 13-species native roster, WebGPU CDOM optical/lighting look-dev spec, and `$0` original asset roadmap. |

---

### Tier 4: Audits & Verification Evidence (Evidentiary)
| Document | Status | Authority | Backlog | Scope / Purpose |
|---|---|---|---|---|
| [Fin repair and Yellow Tang comparison](asset-evidence/aq119/README.md) | **Active** | Evidentiary | `AQ-119` | Blender inventory, five fish profiles and two size-matched tangs in the reef. |
| [Torch and Acropora Blender revisions](asset-evidence/aq70-11/torch-and-crests-20261202/README.md) | **Active** | Evidentiary | `AQ-70.11` | Three installed colonies, neutral comparisons and matched laptop captures. |
| [Foreground and soft coral revisions](asset-evidence/aq70-11/foreground-and-soft-corals-20261202/README.md) | **Active** | Evidentiary | `AQ-70.11` | Twelve installed colonies with matched studio and aquarium views. |
| [Montipora shelf revisions](asset-evidence/aq70-11/montipora-shelves-20261202/README.md) | **Active** | Evidentiary | `AQ-70.11` | Two installed colonies in matched studio and aquarium views. |
| [AQ-108 public-defaults Root review](asset-evidence/aq108/root-review-20261114/README.md) | **Complete** | Evidentiary | `AQ-108` | Public defaults/reset, HTTPS input lifecycle, saved-config preservation,35focused tests/typecheck/build and laptop-only browser evidence. |
| [AQ-15 real CPU thermometer Root source review](asset-evidence/aq15/root-review-20261114/README.md) | **Active** | Evidentiary | `AQ-15` | Current source reader discovers seven live coretemp sensors through the app container's sysfs; the currently running API still reports unavailable, so Root visual review remains open. |
| [AQ-107 chromis contour diagnosis](asset-evidence/aq107/diagnosis-20261114/README.md) | **Active** | Evidentiary | `AQ-107` | Actual exported contour/SDF metrics independently reproduced; model refinement and laptop visual acceptance pending. |
| [Rejected surface-curvature trial](asset-evidence/aq103/rejected-curvature-20261114/README.md) | **Historical** | Evidentiary | `AQ-103` | Laptop-only rejected oval-highlight trial; incorrect initial numeric sampler explicitly excluded; surface correction remains open. |
| [AQ-105 mounted-anemone hosting](asset-evidence/aq105/README.md), [final Root review](asset-evidence/aq105/final-4df19de/README.md) | **Active** | Evidentiary | `AQ-105` | Accepted mounted hosting, species-scoped soft access,875tests and exact two-size native pose/link/control evidence at4df19de; broader art/body/budget gates remain open. |
| [AQ-104 final Root distribution review](asset-evidence/aq104/current-604c8aa/README.md) | **Complete** | Evidentiary | `AQ-104` | Current-source sustained sector utilization, blocked-school recovery, 865 passing tests and both-size native motion/Pause/control evidence; broader art/body/performance gates remain separate. |
| [AQ-104 mixed-roster temporal evidence](asset-evidence/aq104/f084-temporal-investigation.json) / [native staging](asset-evidence/aq104/f084-staging/review.json) | **Active** | Evidentiary | `AQ-104` | Historical f084 controlled60s distribution and frozen staging; superseded for final task acceptance by the current-source Root review above. |
| [Schooling controller CPU samples](asset-evidence/aq41/current-controller-benchmark.json) | **Active** | Evidentiary | `AQ-41` | Raw Node CPU simulation timings for40/48 inhabitants and both aspect-specific layouts; explicitly excludes browser/GPU timing and does not establish a population cap. |
| [Lyretail dorsal contour](asset-evidence/aq70-10/lyretail-dorsal-20261128/README.md) | **Active** | Evidentiary | `AQ-70.10`, `AQ-70.8` | Packed Blender source, exact runtime export and matched laptop contour review. |
| [Chromis and lyretail membrane highlights](asset-evidence/aq70-8/fin-membranes-20261128/README.md) | **Active** | Evidentiary | `AQ-70.8` | Localized fin optics reviewed in matched macros and at tank scale. |
| [Upper-water light shafts](asset-evidence/aq86/bounded-shafts-20261128/README.md) | **Active** | Evidentiary | `AQ-86` | Glass-bounded raymarch and matched upper-water and adjacent-phase samples. |
| [Rubble at the foundation feet](asset-evidence/aq70-12/rock-foot-rubble-20261127/README.md) | **Active** | Evidentiary | `AQ-70.12` | Slope, scatter, exact talus clearance and the live moray click verify criterion 3. |
| [Current reef rock finish](asset-evidence/aq59/rock-surface-20261127/README.md) | **Active** | Evidentiary | `AQ-59` | Matched 1440×900 comparison of the reduced square bump pattern and broader carbonate weathering. |
| [Live-rock runtime material review](asset-evidence/aq59/runtime-20261112/review.json) | **Active** | Evidentiary | `AQ-59` | Neutral carbonate/limited coralline shader refinement at both viewports; exact-export geometry, cave and final art gates remain open. |
| [Native runtime comparison](asset-evidence/aq76/native-20261112/review.json) | **Active** | Evidentiary | `AQ-76` | Both-view native rAF comparison before/after complete-school upgrades; budget failures and warmup limitations remain explicit. |
| [Reachable quality recovery](asset-evidence/aq76/recovery-20261114/README.md) | **Active** | Evidentiary | `AQ-76`, `AQ-70.3` | Healthy60Hz recovery regressions, explicit17.5ms recovery/16.7ms target distinction and unchanged overload/asset gates; full task remains open. |
| [Caption source review](asset-evidence/aq89/source-review-20261114/README.md) | **Active** | Evidentiary | `AQ-89` | Posed-mesh/DOM anchoring,902tests and CPU diagnostics; [final Root native acceptance](asset-evidence/aq89/native-e0def59/README.md) completes AQ-89. |
| [Deterministic before baseline](asset-evidence/aq70-2/baseline-before/review.json) | **Complete** | Evidentiary | `AQ-70.2` | Four presets, both viewports,16 native PNGs/sidecars,8 byte-identical pairs; fixed High inspection stats do not certify normal performance or final art. |
| [Reef Fresh coral tissue and host](asset-evidence/reef-coral-tissue-20261216/README.md) | **Active** | Evidentiary | `AQ-82.1`, `AQ-70.11.9`, `AQ-70.11.8`, `AQ-70.11.10` | Standard branch continuity, rose anemone revisions, individual tentacle motion and measured visits by the ocellaris. |
| [WebGPU hammer coral](asset-evidence/reef-hammer-20261214/README.md) | **Active** | Evidentiary | `AQ-70.11.1`, `AQ-70.11.2`, `AQ-70.11.3` | Matched tissue close-ups, clock regression and shared current measurements. |
| [Fine waterline reflections](asset-evidence/aq150/README.md) | **Active** | Evidentiary | `AQ-150` | Matched Max and Standard waterline crops, highlight coverage and motion checks. |
| [WebGPU overhead lighting](asset-evidence/reef-led-20261213/README.md) | **Active** | Evidentiary | `AQ-70.6.1`, `AQ-70.6.2` | Matched Max lighting and waterline captures, brightness measurements and fallback checks. |
| [WebGPU and WebGL comparison](asset-evidence/reef-webgpu-20261213/README.md) | **Active** | Evidentiary | `AQ-149` | Two production renderer builds, matched screenshots and fallback verification. |
| [Max WebGL measurements](asset-evidence/reef-webgl-20261213/README.md) | **Active** | Evidentiary | `AQ-146`, `AQ-147`, `AQ-148` | Paired production timings, native fish and coral crops, and rendering fallback checks. |
| [Reef Fresh photo review](asset-evidence/reef-realism-20261213/README.md) | **Active** | Evidentiary | `AQ-134` through `AQ-145` | Matched fish and coral renders, model width through turns, pectoral strokes and hammer translucency. |
| [Reef realism comparison](asset-evidence/reef-realism-20261212/README.md) | **Active** | Evidentiary | `AQ-125` through `AQ-133` | Matched visuals, Max frame measurements, bake instructions and Blender backups. |
| [Reef depth reuse](asset-evidence/aq124/README.md) | **Active** | Evidentiary | `AQ-124` | Exact image comparisons, draw counts and paired production frame times. |
| [Max showcase measurements](asset-evidence/aq123/README.md) | **Active** | Evidentiary | `AQ-123` | Preset-specific loading and memory budgets, 2× production timing and remaining hardware validation. |
| [Four Blender colonies](asset-evidence/aq122/README.md) | **Active** | Evidentiary | `AQ-122` | Standalone Cycles portraits, packed source checks, wall and crest mounts, and viewport review. |
| [Reference match and homepage review](asset-evidence/aq70-13/reference-20261211/README.md) | **Active** | Evidentiary | `AQ-70.13`, `AQ-70.6` | Matched homepage framing, arch clearance, coral mounts, water and substrate lighting. |
| [Live-rock base with livestock](asset-evidence/aq70-13/live-rock-base-20261202/README.md) | **Active** | Evidentiary | `AQ-70.13` | Matched overview and close-up of the lower islands, limestone surface and sand contact. |
| [Asymmetric reef placement review](asset-evidence/aq70-13/layout-20261112/review.json) | **Active** | Evidentiary | `AQ-70.13` | Shared placement/contact/navigation transforms and taller left formation; metric scale, central arch and final composition acceptance remain open. |
| [Current coral-origin integration](asset-evidence/aq82/current-origins-20261113/review.json) | **Active** | Evidentiary | `AQ-82` | Actual rendered mount origins replace stale canonical socket inputs; offset/transform/failure tests and native two-size links pass, while anatomical contact/permeability remain open. |
| [Tailspot blenny perch review](asset-evidence/aq82/blenny-perch-20261127/README.md) | **Active** | Evidentiary | `AQ-82` | Normal spawn through measured arch arrival, stable hold and the live service click in the wide reef. |
| [Clownfish host approach](asset-evidence/aq82/clownfish-host-20261129/README.md) | **Active** | Evidentiary | `AQ-82` | Verified normal-spawn route retention, settled clownfish motion, and native body picking. |
| [Current-source rock fallback review](asset-evidence/aq58/current-fallback-20261113/review.json) | **Active** | Evidentiary | `AQ-58` | Current displayed geometry drives conservative startup/failure bounds; source-bound tests, native two-size links and fail-closed controller checks pass; caves/envelopes remain open. |
| [Bounded water interface review](asset-evidence/aq103/interface-20261113/review.json) | **Active** | Evidentiary | `AQ-103` | Exact-source two-size native views and actual-controller freeze/lifecycle review; front-meniscus visibility and final fixture contrast remain open. |
| [Rear substrate transition review](asset-evidence/aq86/rear-seam-20261112/review.json) | **Active** | Evidentiary | `AQ-86`, `AQ-70.12` | Native before/after views at both sizes accept softer floor/wall contact and confirm corrected mapless edge shader; frozen timings do not establish runtime cost. |
| [Runtime rock source audit](asset-evidence/aq59/runtime-source-audit-20261112/review.json) | **Active** | Evidentiary | `AQ-59`, `AQ-94`, `AQ-101` | Read-only native/export inventories identify merged foundations, missing modular library/2048 atlas and runtime/canonical hash mismatch; historical completion gates reopened. |
| [Wide reef face colonies](asset-evidence/aq101/wide-face-colonies-20261121/README.md) | **Active** | Evidentiary | `AQ-101` | Supported default reef colonies, native layout and left apron comparisons, and actual export collision checks. |
| [Right cave shoulder colonies](asset-evidence/aq101/right-cave-shoulders-20261128/README.md) | **Active** | Evidentiary | `AQ-101`, `AQ-70.13` | Supported right-face sites with laptop comparison, moray picking and a combined-reef opening query. |
| [Ground052 sand review](asset-evidence/aq70-12/ground052-20261129/README.md) | **Active** | Evidentiary | `AQ-70.12` | Photogrammetry source, runtime delivery and matched laptop material comparison. |
| [Front reef fixture](asset-evidence/aq70-6/front-fixture-20261129/README.md) | **Active** | Evidentiary | `AQ-70.6` | Matched laptop fixture comparison and independent look-dev channel control. |
| [Left Acropora crest](asset-evidence/aq70-11/left-crest-20261121/README.md) | **Active** | Evidentiary | `AQ-70.11` | Broader corymbose companion below the antler, with native comparison and exact export seating and collision checks. |
| [Xenia tissue colors](asset-evidence/aq88/xenia-20261127/README.md) | **Active** | Evidentiary | AQ-88 | Matched laptop tissue colors and polyp detail. |
| [Coral companions](asset-evidence/aq70-11/companion-colonies-20261127/README.md) | **Active** | Evidentiary | AQ-70.11, AQ-70.13 | Matched laptop composition, apron attachment and cave clearance. |
| [Broader left Acropora crest](asset-evidence/aq70-11/broader-left-crest-20261129/README.md) | **Active** | Evidentiary | `AQ-70.11` | Matched laptop crest comparison and measured contact and clearance. |
| [Upper-left Montipora terrace](asset-evidence/aq70-11/upper-montipora-20261129/README.md) | **Active** | Evidentiary | `AQ-70.11` | Matched plating-coral study and assembled rock support checks. |
| [Left Lobophyllia apron](asset-evidence/aq70-11/left-apron-20261121/README.md) | **Active** | Evidentiary | `AQ-70.11` | Native laptop placement, sampled support and actual reef clearance checks. |
| [Moray cave backing](asset-evidence/aq106/cave-backing-20261122/README.md) | **Active** | Evidentiary | `AQ-106` | Native laptop cave and inspection views plus exact-export sightline and head-clearance checks. |
| [Yellow tang cornea](asset-evidence/aq70-8/yellow-tang-eye-20261127/README.md) | **Active** | Evidentiary | `AQ-70.8` | Matched native eye-material comparison and localized pixel differences. |
| [Schooling fish fin lighting](asset-evidence/aq70-8/schooling-fin-light-20261127/README.md) | **Active** | Evidentiary | `AQ-70.8`, `AQ-70.10` | Matched laptop fin-lighting comparisons and localized luma samples. |
| [Watchman goby eye](asset-evidence/aq70-8/goby-eye-20261128/README.md) | **Active** | Evidentiary | `AQ-70.8` | Matched laptop macros and eye reflection measurements. |
| [Watchman goby dorsal fins](asset-evidence/aq70-8/goby-dorsal-20261128/README.md) | **Active** | Evidentiary | `AQ-70.8`, `AQ-70.10` | Matched laptop comparison of the dorsal material. |
| [Chromis fin lighting](asset-evidence/aq70-8/chromis-membrane-20261129/README.md) | **Active** | Evidentiary | `AQ-70.8`, `AQ-107` | Matched laptop chromis comparison and current recipe provenance. |
| [Watchman goby surface](asset-evidence/aq70-8/watchman-goby-20261127/README.md) | **Active** | Evidentiary | `AQ-70.8` | Matched laptop macros and roughness comparison for the current goby export. |
| [Lower right reef](asset-evidence/aq70-13/lower-right-20261127/README.md) | **Active** | Evidentiary | AQ-70.13 | Matched laptop comparison, mat support and moray clearance. |
| [Current glass review](asset-evidence/aq102/current-enclosure-20261127/README.md) | **Active** | Evidentiary | AQ-102 | Native containment, motion hold, link and isolated coral contributions to the side reflections. |
| [Taller coral and glass preview](asset-evidence/aq70-13/taller-20261112/review.json) | **Active** | Evidentiary | `AQ-70.13`, `AQ-102` | User-requested larger upper colonies and clear enclosure/true side-reflection handoff at both viewports; full composition and glass art/cost gates remain open. |
| [Shaft compositing review](asset-evidence/aq86/compositing-20261112/review.json) | **Active** | Evidentiary | `AQ-86` | Corrected alpha attenuation, tank-only raymarch and render-state recovery; rear seam and final art remain open. |
| [Reduced-motion turn hold](asset-evidence/aq49/reduced-motion-20261112/review.json) | **Active** | Evidentiary | `AQ-49` | Controller regression and native two-size hold/resume proof; full turning art review remains open. |
| [Fish height and depth distribution](asset-evidence/aq87/distribution-20261112/review.json) | **Active** | Evidentiary | `AQ-87` | Exact-source laptop/phone views with copied ecological bands, eleven inhabitants and eight phone targets; accepts current-roster visual spread, not body clearance or full task completion. |
| [Current runtime rig reset check](asset-evidence/aq12-1/current-runtime-clip-check.json) | **Complete** | Evidentiary | `AQ-12.1` | All16 actual runtime URL mappings pass clip/overlay reset and pause checks after continuous-turn changes; excludes material, license and clearance acceptance. |
| [Ambient lighting Root review](asset-evidence/aq14-2/root-visual-review.json) | **Active** | Evidentiary | `AQ-14.2`, `AQ-70.6` | Native DPR1 captures at both required CSS sizes after surface/caustic refinement; art, freeze and performance limits explicitly remain open. |
| [Nine fish candidate provenance](asset-evidence/aq12/splat-candidate-provenance.json) | **Active** | Evidentiary | `AQ-12`, `AQ-70.10` | Exact candidate/donor hashes, retained payload proof, owner confirmation and derivative credit; no asset promotion. |
| [Fish silhouette proportion audit](asset-evidence/aq70-10/silhouette-proportion-audit.json) | **Active** | Evidentiary | `AQ-70.10` | Cited FishBase & project-original reference silhouette height-to-length ratios vs. measured GLB proportions against the 8% cap across all 13 `splat-fish` species. |
| [AQ-70.12 sand functional review](asset-evidence/aq70-12/functional-review.json) | **Active** | Evidentiary | `AQ-70.12` | Real WebGL shader/phase comparisons; final sand art, physical grain and budgets remain open. |
| [AQ-70.14 caption/access review](asset-evidence/aq70-14/review.json) | **Complete** | Evidentiary | `AQ-70.14` | Both-viewport compact captions, native intercepted-label routing, keyboard/touch/modal access and exact PNGs. |
| [`code-review-findings.md`](code-review-findings.md) | **Active** | Evidentiary | `AQ-61` | Comprehensive codebase audit: runtime picking desync, mobile memory allocations, narrow-viewport navigation locks. |
| [`agent-change-audit.md`](agent-change-audit.md) | **Complete** | Evidentiary | `AQ-57` | Root audit of concurrent agent changes, rejected runtime experiments, and baseline restoration. |
| [AQ-58 fish player and clip-only review](asset-evidence/aq58/fish-player-review.json) | **Active** | Evidentiary | AQ-58 | Source-pinned clean-pose reset compatibility and conditional supplied clip-only spheres; main-scene collision remains open. |
| [AQ-71 effective PMREM review](asset-evidence/aq71/sand-ibl-20261113/README.md) | **Active** | Evidentiary | AQ-71 | Explicit shared material bindings and native two-size exposure acceptance; controlled runtime parity open. |
| [AQ-71 reef indirect light](asset-evidence/aq71/reef-fill-20261121/README.md) | **Active** | Evidentiary | AQ-71 | Matched laptop views and pixel samples of the stronger reef material lighting. |
| [AQ-70.13 eighty-percent reef mass](asset-evidence/aq70-13/fill-80-20261113/README.md) | **Active** | Evidentiary | AQ-70.13 | Much taller foundations, inherited socket poses, actual geometry navigation and native two-size review; broader metric/reference acceptance open. |
| [AQ-70.11 flowing torch](asset-evidence/aq70-11/flowing-torch-20261113/README.md) | **Active** | Evidentiary | AQ-70.11 | Saved soft-tissue/rigid-skeleton model, material role binding, finite transmission sampling and actual-loader motion proof; full tissue/variant rubric open. |
| [AQ-70.11 bushy right coral](asset-evidence/aq70-11/corymbose-20261113/README.md) | **Active** | Evidentiary | AQ-70.11 | Original saved branching crown, safe atlas padding and exact two-size compatibility; full rubric/macros/archetypes remain open. |
| [AQ-70.11 antler coral and taller crest](asset-evidence/aq70-11/antler-20261113/README.md) | **Active** | Evidentiary | AQ-70.11, AQ-70.13 | Saved original branching colony, authored PBR integration and native vertical-fill review; broader archetypes, scale, clearance and art remain open. |
| [AQ-94 supported arch growth](asset-evidence/aq94/arch-growth-20261113/README.md) | **Active** | Evidentiary | AQ-94 | Four measured native sockets, reused coral growth, authored-rock preservation and conservative coral bounds; final reef art/library open. |
| [AQ-94 central arch review](asset-evidence/aq94/central-arch-20261113/README.md) | **Active** | Evidentiary | AQ-94 | Saved packed custom arch, isolated reef sync, actual geometry passage tests and native two-size composition; full modular library/art open. |
| [AQ-42 displaced bounds review](asset-evidence/aq42/displacement-bounds-review.json) | **Active** | Evidentiary | AQ-42 | Continuous shader extrema, actual eight-asset audit and camera/shadow frustum regressions; remaining art and scene acceptance is tracked in AQ-70.11. |
| [AQ-53 raw-mask runtime proof](asset-evidence/aq53/review.json) | **Complete** | Evidentiary | AQ-53 | Exact eight-coral raw masks, indexed pinned bases and shared surface/depth runtime curve; actual GPU motion and pause checks. |
| [AQ-60 natural initial spread](asset-evidence/aq60/spawn-review.json) | **Active** | Evidentiary | AQ-60 | Root native starting composition, safe headings/movement and survivor-state checks; broader scale task remains open. |
| [AQ-64 state preservation proof](asset-evidence/aq64/review.json) | **Complete** | Evidentiary | AQ-64 | Actual controller identity/resource tests and native edit/add/remove/reorder continuity at both target sizes. |
| [AQ-65 GPU attenuation proof](asset-evidence/aq65/gpu-ao-review.json) | **Complete** | Evidentiary | AQ-65 | Actual shader float readpixels match the CPU curve; bounded turn/pitch recovery tests. |
| [AQ-66 thumbnail evidence](asset-evidence/aq66/review.json) | **Complete** | Evidentiary | AQ-66 | Optimized image metrics, preserved PNG originals and native failed-artwork recovery proof. |
| [`asset-evidence/aq63/review.json`](asset-evidence/aq63/review.json) | **Complete** | Evidentiary | `AQ-63` | Root interaction tests, native browser observations and two viewport screenshots; no scene/art acceptance. |
| [`accessibility-audit.md`](accessibility-audit.md) | **Active** | Evidentiary | `AQ-6`, `AQ-50` | WCAG / keyboard navigation audit, focus trapping, reduced motion behavior, dual viewport checks. |
| [`service-mapping-review.md`](service-mapping-review.md) | **Complete** | Evidentiary | `AQ-8`, `AQ-56` | Verified starter homelab roster: Komodo, WatchMyBirds, Paperless, Home Assistant, Ombi. |
| [`asset-pipeline-proof.md`](asset-pipeline-proof.md) | **Active** | Evidentiary | `AQ-40` | Material baking, export validation, and technical pipeline proof records. |
| [`fish-assets.md`](fish-assets.md) | **Active** | Evidentiary | `AQ-40`, `AQ-106` | Thumbnail provenance, recognition art, and the separately recorded picker-only moray image. |
| [`fish-art-provenance.json`](fish-art-provenance.json) | **Canonical** | Fixture | `AQ-40` | Machine-readable SHA-256 hashes and provenance records for 2D cutout art. |
| [`asset-evidence/fish-rig-inventory.md`](asset-evidence/fish-rig-inventory.md) | **Active** | Evidentiary | `AQ-49.1` | Exact bone names and rotation channel inventory for 8 candidate fish rigs (174 total channels). |
| [`asset-evidence/fish-rig-inventory.json`](asset-evidence/fish-rig-inventory.json) | **Canonical** | Fixture | `AQ-49.1` | Machine-readable JSON inventory of rig tracks and joint hierarchies. |
| [`asset-evidence/aq58/3d-collision-review.md`](asset-evidence/aq58/3d-collision-review.md) | **Active** | Evidentiary | `AQ-58` | True 3D swept-volume collision analysis, cave clearances (20-60mm pass, 70mm blocked). |
| [`asset-evidence/aq58/README.md`](asset-evidence/aq58/README.md) | **Active** | Evidentiary | `AQ-58` | Directory overview of AQ-58 collision test fixtures and report outputs. |
| [`asset-evidence/aq58/left-collision-geometry.fixture.json.gz`](asset-evidence/aq58/left-collision-geometry.fixture.json.gz) | **Canonical** | Test Fixture | `AQ-58` | Compressed rock mesh fixture parsed directly by `mesh-collision.test.ts` & `mesh-habitat.test.ts`. |
| [`asset-evidence/aq57/README.md`](asset-evidence/aq57/README.md) | **Complete** | Evidentiary | `AQ-57` | Geometry verification report, rendering script outputs, and quarantine log for unaccepted assets. |
| [`asset-evidence/aq52-left-socket-report.json`](asset-evidence/aq52-left-socket-report.json) | **Canonical** | Test Fixture | `AQ-52` | Measured export geometry for left rock coral sockets (validated by `socket-report-freshness.test.ts`). |
| [`asset-evidence/aq52-right-socket-report.json`](asset-evidence/aq52-right-socket-report.json) | **Canonical** | Test Fixture | `AQ-52` | Measured export geometry for right rock coral sockets (validated by `socket-report-freshness.test.ts`). |

---

### Tier 5: Operations & Runbooks (Operational)
| Document | Status | Authority | Backlog | Scope / Purpose |
|---|---|---|---|---|
| [External sharing](external-sharing.md) | **Active** | Operational | `AQ-158`, `AQ-166`, `AQ-187`, `AQ-212` | Authelia, the Caddy matcher, session expiry, read-only demo mode and private equipment. |
| [`deployment.md`](deployment.md) | **Active** | Operational | `AQ-10` | Production deployment guide: Docker container on `trappserv.er`, Node 24 runtime, environment config. |
| [`socket-verification.md`](socket-verification.md) | **Active** | Operational | `AQ-52` | Offline verification tool instructions (`scripts/check-socket-reports.mjs`) for rock coral sockets. |

---

### Tier 6: Research Spikes & Feasibility Studies (Informational)
| Document | Status | Authority | Backlog | Scope / Purpose |
|---|---|---|---|---|
| [`open-source-asset-and-motion-research.md`](open-source-asset-and-motion-research.md) | **Complete** | Informational | `AQ-5` | Survey of CC0 / CC-BY 4.0 3D models and motion rigs within the $0 budget. |
| [`sketchfab-motion-review.md`](sketchfab-motion-review.md) | **Complete** | Informational | `AQ-36` | Direct observation of Adam Prejean's animated aquarium in Sketchfab viewer. |
| [`mesh2motion-review.md`](mesh2motion-review.md) | **Complete** | Informational | `AQ-37` | Investigation into Mesh2Motion retargeting and Chrome browser file-URL security blocks. |
| [`network-traffic-source.md`](network-traffic-source.md) | **Complete** | Informational | `AQ-17` | Investigation of `/proc/net/dev` and Docker container network interface metrics. |
| [`gemini-research-links.md`](gemini-research-links.md) | **Active** | Informational | `AQ-5` | Research links and biological reference materials for coral and fish anatomy. |
| [`photorealism-reference.md`](photorealism-reference.md) | **Active** | Informational | `AQ-70.1` | **Project goal visual** ([`more-realistic-reef-guide.png`](more-realistic-reef-guide.png)) + 35 exact visual references and 11 gallery/resource/model links, plus per-item verified CC0 / CC BY 4.0 candidate and rejection ledger. |
| [`photorealism-rubric.md`](photorealism-rubric.md) | **Active** | Informational | `AQ-70.1` | Visual pass/fail criteria, numeric color/exposure/caustic-frequency targets and repeatable `measure-capture-histograms.mjs` method, measured `AQ-70.2` baseline gap table, and real-time-vs-baked recommendation. |
| [`baked-lighting-spike.md`](baked-lighting-spike.md) | **Active** | Informational | `AQ-70.7` | Hybrid baked/real-time pipeline spike: feasibility, Three.js lightmap integration, Blender Cycles workflow, recommendation (pilot one island) and follow-up breakdown. |

---

### Tier 7: Historical Archives & Superseded Drafts (Historical)
| Document | Status | Authority | Successor | Scope / Purpose |
|---|---|---|---|---|
| [`design.md`](design.md) | **Superseded** | Historical | [`requirements.md`](requirements.md) | Early 2026-11-02 dashboard cards layout. Retained for historical context. |
| [`deployment-2.md`](archive/deployment-2.md) | **Archived** | Historical | [`deployment.md`](deployment.md) | Nitro/Node 24 preliminary hosting research and read-only discovery draft; content retained from the former `deployment 2.md` path. |
| [`rendering-research-history.md`](rendering-research-history.md) | **Archived** | Historical | [`rendering.md`](rendering.md) | Historical multi-engine spike notes and early asset experiments. |
| [`reef_aquarium_all_code.md`](reef_aquarium_all_code.md) | **Archived** | Unverified | None | Raw monolithic code dump from external Gemini interaction. |
| [`gemini_planning.md`](gemini_planning.md) | **Archived** | Historical | None | Unedited conversation log from external Gemini planning session. |

---

## 3. How to Contribute New Documentation (Agent Protocol)

Follow this 6-step checklist when authoring documentation:

```
[1. Check Prior Art]   --> Search docs/README.md & Backlog.md
[2. Copy Template]     --> Copy docs/framework/TEMPLATE.md
[3. Populate Header]   --> Fill AGENT_DOC_METADATA & Context Alert
[4. Register in Hub]   --> Add entry to docs/README.md (Sections 1 & 2)
[5. Link in Backlog]   --> Run `backlog task edit <ID> --doc docs/<path>`
[6. Commit Task]       --> Stage scoped files & commit: `git commit -m "docs(AQ-XX): ..."`
```

For full details, edge cases, and deprecation protocols, refer to [`docs/framework/DOCUMENTATION_FRAMEWORK.md`](framework/DOCUMENTATION_FRAMEWORK.md).
