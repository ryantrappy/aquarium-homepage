# Aquarium Homepage requirements

<!-- AGENT_DOC_METADATA
Category: Governance / Requirements
Status: Canonical / Active
Authority: Binding Product Specification
Backlog: AQ-1, AQ-2, AQ-14, AQ-103, AQ-106
Owner: @root
Updated: 2026-12-01
Upstream: AGENTS.md
Downstream: All technical tasks and specifications
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Governance / Requirements
> - **Status**: Canonical / Active
> - **Authority**: Binding Product Goal
> - **Summary**: Primary product requirements, success criteria (photorealistic living reef aquarium, realistic swimming, clickable service links), asset licensing policies ($0, CC0/CC-BY 4.0), and non-goals.

## Product goal

The primary goal is a photorealistic, living reef aquarium: realistic fish should fill almost the entire main view and serve as clickable links to configured homelab services. Service navigation and configuration should support that aquarium experience while staying visually unobtrusive.

## Showcase v1 scope

The user confirms all 19 tasks already In Progress plus AQ-108 as the fixed scope for a fun, shareable showcase. [The release scope record](showcase-v1-finalization.md) lists the exact 20 tasks. Other unfinished Backlog work remains open for future versions. This supersedes the previous requirement to finish every open task for this version; it does not weaken scoped acceptance criteria or Root review. AQ-108 uses familiar public example websites and an HTTPS-prefilled Add service field, while preserving existing saved user configuration.

## Prototype status and success criterion

The OpenPencil file remains an editable starting point. The app now has a technical 3D scene with moving fish and depth-aware reef geometry, but that integration is still under visual and behavior review and does not yet establish the photorealistic, lifelike result that defines success. A finished implementation must show fish as living animals through articulated body, fin, and tail movement, species-aware turns and speed, and convincing integration with water and lighting. A still sprite sliding through the tank does not count as completed lifelike animation.

## Asset and delivery policy

- Keep visual asset acquisition at **$0**. Use only exact assets with a verified `CC0` or `CC BY 4.0` license, or assets made specifically for this project. Record attribution for `CC BY 4.0` assets. Do not use paid assets or `NC`/`ND` assets unless the user explicitly changes this policy; a free download alone does not establish usable rights.
- Work local-first. Root may commit and push reviewed milestones; the user handles deployment. Do not deploy from an agent session or schedule incremental server deployments; verify the work locally and hand off deployment steps.

## Modular reef direction

Replace the fused, stretched reef scan with bare live-rock foundations and separately authored coral colonies mounted on supported named sockets. AQ-40 defines the asset pipeline. AQ-59 owns foundation and socket validation, AQ-70.11 owns coral authoring and review, and AQ-70.13 owns the assembled scene. Keep rejected scan-cleanup attempts as research history.

Use [the modular authoring specification](modular-coral-and-live-rock-spec.md) with [the implementation asset contract](asset-contract.md). New assets use canonical meters, Y-up export and applied unit-scale roots; coral masks stay separate from display color/opacity. Real cave voids, coral attachment and species habitat require geometry/clearance evidence. Numeric art parameters in the reference are starting proposals, not universal biological measurements.

## First-pass requirements

- Use Vite, React, TypeScript, and TanStack Start.
- Show a reef aquarium with service entries represented by selectable fish or aquarium objects.
- Give aquarium inhabitants randomized swimming movement so they do not all follow the same fixed path.
- Provide settings to add and edit a service's display name, URL, and fish choice.
- Show a small species thumbnail beside every fish option in the service fish selector so names and appearances are easy to match ([AQ-33](../backlog/completed/aq-33%20-%20Show-species-thumbnails-in-service-fish-selectors.md)).
- Settings can add display-only fish with an optional name and an empty service URL (AQ-93). These fish can be inspected without opening a service.
- Persist settings simply on the client for the initial version.
- Make service and settings controls operable by keyboard and respect the system reduced-motion preference in the first-pass prototype.
- Keep the standard catalogue focused on reef fish; freshwater mode and catalog separation are future work. AQ-106 explicitly adds the existing partial snowflake moray as one selectable service species, restricted to the bottom-right cave; it is not an ambient fish or a complete-model swimming fallback.

## Responsive verification scope

**User update2026-11-14:** stop phone checks and assume phone behavior. Going forward, perform native visual verification only at1440×900 CSS pixels; do not repeat phone captures or a device matrix unless the user asks again. Earlier phone evidence remains historical evidence, not an assumption converted into a new verification claim. This supersedes the earlier two-viewport testing requirement below.

Verify responsive behavior at two CSS viewports only: **402×874** as an iPhone 18 Pro proxy and **1440×900** as a normal laptop viewport. The iPhone proxy is inferred from Apple's [1206×2622 native display resolution](https://www.apple.com/iphone-18-pro/specs/) divided by a 3× pixel ratio; it is a CSS viewport estimate, not an Apple-published CSS dimension. Do not expand this into a broad phone, tablet, or device matrix unless requested. Older viewport measurements and review comments remain historical records; do not repeat those checks.

The standard supported reef-fish roster contains 16 species and is documented in the [reef fish roster target](reef-fish-roster.md). AQ-106 adds one separate snowflake-moray service extension using the supplied partial model. The standard roster remains a planning target, not a claim that all 16 species or licensed visual assets are implemented in the app.

## Design direction

- The primary goal is a highly creative, cool homepage that reads as an actual fish tank. Realistic fish swimming should occupy almost the entire main view.
- Show the front-on water portion of a reef display tank with crisp, deep focus and true perspective. Make live rock, coral, and sand clearly visible in the habitat; avoid a blurry background or open-ocean vignette.
- Remove the page header and marketing title. Do not show the "On the reef" service list, a fixed dock, or app cards on the main view. Show the service list only inside a modal opened when the user deliberately selects a small Services button.
- Keep only compact, aquarium-themed Pause, Services, and Settings controls visible. Settings and the Services list remain available without competing with the fish or habitat.
- Preserve working pause and settings behavior while prioritizing the aquarium experience. Accessibility, keyboard operation, and reduced-motion behavior remain requirements.
- Fish and aquarium life should read as realistic. Future asset work may explore realistic images, 3D, video, or animation, subject to an appropriate asset source and licensing.
- Build the reef as a true 3D habitat so fish can pass naturally in front of and behind the rock and coral while the scene keeps its sharp, front-on, contained tank composition. Fish should route around solid reef geometry, and labels and click targets must respect visual occlusion.
- Make reef interaction locations available to behavior systems as typed habitat locations, including applicable crevices/hideouts, perches, host anemones, and foraging surfaces. Compatibility must follow the target species briefs.
- Give every species in the 16-fish standard target roster its own stable-ID keyed behavior profile, consumed by a shared engine. The AQ-106 snowflake moray has a separate fixed-cave profile for its partial supplied model. Profiles express appropriate movement, depth/zone, habitat interactions, and supported state transitions; individual fish vary independently within their species profile. This is implementation configuration, not a user-facing profile editor.
- Aquarium decor may become link hotspots in a later pass.
- Deliver the visual direction as an editable design file in OpenPencil, along with a preview that can be opened and reviewed.
- A later accessibility task performs a thorough audit and polish pass on the keyboard and reduced-motion support already present in the first-pass prototype.
- Follow the primary success criterion above and the detailed [design principles](design-principles.md); use the editable OpenPencil composition as a baseline that may evolve to achieve photorealism.

### Underwater water surface

- The view from below must read as a continuous water-air interface, not a flat ceiling covered in stretched static. Use the shared canonical wave field with smooth, distance-filtered capillary facets; keep the canonical waves themselves stable for the lighting and caustics that share them.
- Shade the interface as a softened approximation of the underwater critical-angle transition: steeper facets open Snell's window to the overhead fixture, while grazing facets reflect deep water and only a restrained, soft coral glow in the rear/mid-water region. Do not present this as ray-traced coral reflection.
- Avoid dense cellular dots, high-frequency stripe/barcode patterns, and bright saturated reef colors painted across the whole ceiling. The overhead fixture should remain readable rather than being replaced by those effects.
- Keep the plane horizontal at the configured surface height and bounded to the current glass enclosure in both responsive layouts. Fade its rear edge into the existing water backdrop, keep side fades inside the glass, and show a thin silver-cyan meniscus just inside the front-glass water line.
- Surface animation must follow the shared pause, reduced-motion, and hidden-page clock behavior.

### Read-only aquarium telemetry

Add three separate, configurable aquarium equipment indicators. They visualize actual homelab measurements as part of the scene, not as conventional dashboard overlays:

- A heater thermometer displays the real CPU temperature from a selected homelab server or temperature sensor.
- A top-off reservoir displays remaining disk space. Settings allow choosing one disk or aggregating all unique disks. An aggregate uses the correct free-space-to-total-space weighted percentage and avoids counting duplicate mounts; the selected scope is visible.
- A pump gear or flow element displays actual network traffic rates for a chosen interface or source, with ingress and egress clearly distinguished.

The implementation worker researches current integration options and leaves the data-source choice configurable rather than assuming a specific source. These indicators are read-only: they do not change the server, disk, or network configuration. If a source is unavailable or stale, show that state honestly and never substitute simulated or fabricated healthy-looking measurements. This telemetry is not service health monitoring.

### Marine-life visual references

- [NOAA Fisheries: Banggai cardinalfish resources](https://www.fisheries.noaa.gov/species/banggai-cardinalfish/resources)
- [Monterey Bay Aquarium: clownfish](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/clownfish)

These are biological and visual references, not permission to reuse their photography or other assets. Any selected production asset needs a verified usable license.

### First-pass design deliverables

- Original editable baseline: [design/reef-control.fig](../design/reef-control.fig)
- Original review preview: [design/reef-control-preview.png](../design/reef-control-preview.png)
- Current front-on aquarium revision: [design/reef-control-v2.fig](../design/reef-control-v2.fig), [main preview](../design/reef-control-v2-preview.png), and [Services modal preview](../design/reef-control-v2-modal-preview.png)
- Reproducible design builder: [design/build-openpencil.js](../design/build-openpencil.js)

## Future work to track separately

- **Highest priority:** AQ-5 is the central investigation for choosing the rendering engine, photorealistic fish assets, and animation pipeline before production animation architecture is committed. Its candidate shortlist is [PlayCanvas](https://playcanvas.com/), [Three.js](https://threejs.org/), and [Babylon.js](https://www.babylonjs.com/); the investigating agent chooses the best fit using comparable fish/reef assets and evidence, separating engine capability from asset and rig quality. Consider linked investigations AQ-34 through AQ-38, AQ-12/AQ-13, AQ-14.2, and AQ-18 through AQ-32 together as evidence inputs; they remain separate deliverables and need not all be Done before AQ-5 concludes.
- **Highest priority:** Build species-aware lifelike swimming and prevent still-sprite translation from being treated as completion (AQ-12).
- **Highest priority:** Refine the assembled 3D reef in [AQ-70.13](../backlog/tasks/aq-70.13%20-%20Recompose-the-aquascape-for-a-densely-stocked-naturally-scaled-front-on-reef-tank.md). Verify obstacle-aware movement and occlusion-aware labels and click targets in [AQ-58](../backlog/tasks/aq-58%20-%20Replace-unsafe-rock-collision-declarations-with-measured-conservative-geometry.md), and geometry-derived habitat interactions in [AQ-82](../backlog/tasks/aq-82%20-%20Replace-monolithic-coral-canopy-collision-boxes-with-permeable-coral-interaction-zones-and-socket-derived-habitat-anchors.md).
- **Highest priority:** Define and validate separate typed behavior profiles for the 16 standard stable species IDs and connect them to a shared engine ([AQ-35](../backlog/completed/aq-35%20-%20Define-typed-behavior-profiles-for-all-15-reef-fish-species.md)); use the sourced [reef fish roster](reef-fish-roster.md) and its per-species animation tasks as the behavior basis. AQ-106 separately covers the fixed-cave moray service exception.
- Use the reviewed [fish behavior design notes](fish-behavior-design.md) alongside the Gemini planning reference. Implement the small per-fish state runtime and event hooks in [AQ-44](../backlog/completed/aq-44%20-%20Implement-a-lightweight-per-fish-behavior-state-runtime.md), then the reusable species-compatible anchor interactions in [AQ-45](../backlog/tasks/aq-45%20-%20Implement-species-compatible-interactions-with-reef-habitat-anchors.md). Keep per-instance state separate from species profiles and deformation, use only supported anchor/state combinations, and preserve single-fish startle behavior.
- Other roster extensions remain separate work: [AQ-46](../backlog/completed/aq-46%20-%20Research-moray-and-garden-eel-options-for-a-future-reef-roster.md) researches distinct moray and garden-eel candidates, while AQ-106 authorizes only the supplied snowflake moray as a selectable fixed-cave service. Garden eel and cleaner-wrasse work remain future; [AQ-47](../backlog/completed/aq-47%20-%20Research-cleaner-wrasse-station-interactions-for-a-future-reef-roster.md) does not add a species to the current catalog.
- Review [Sketchfab's Virtual Aquarium ALL Fish Animated](https://sketchfab.com/3d-models/virtual-aquarium-all-fish-animated-8de6bc7d49c64649910a199e7405ecb6) as animation inspiration and map observed takeaways to AQ-5, AQ-12, AQ-13, and AQ-18 through AQ-32 ([AQ-36](../backlog/completed/aq-36%20-%20Review-the-Sketchfab-animated-aquarium-as-a-fish-motion-reference.md)). Search-indexed page metadata names Adam Prejean (@adamprejean), publication date July 6, 2022, and describes animated swim cycles; the viewer/playback remains unverified until this review is completed. Do not assume its species match the target roster or that its license permits reuse.
- Investigate [Mesh2Motion](https://mesh2motion.org/) as a possible rigging and animation-transfer workflow ([AQ-37](../backlog/completed/aq-37%20-%20Investigate-Mesh2Motion-fish-rigs-and-animation-transfer.md)). Verify candidate source and license terms individually; use owned or appropriately licensed samples for import/export proofs, with any production workflow change tracked separately.
- Evaluate Babylon.js as a candidate rendering engine for the reef habitat and animated fish ([AQ-38](../backlog/completed/aq-38%20-%20Evaluate-Babylon.js-for-photorealistic-reef-and-animated-fish-rendering.md)). Compare with AQ-5 and the current implementation using controlled assets; engine features alone do not ensure photorealism.
- Add the realistic startle-and-recover reaction while opening the selected service in a new tab immediately (AQ-13).
- After AQ-5, AQ-12, and the front-on environment iteration, add restrained habitat motion: subtle water ripples and coherent caustics, gentle motion in soft polyps/anemones, and stable hard coral and rock (AQ-14.2).
- Add a freshwater toggle and keep freshwater and saltwater catalogs separate. [Backlog draft 1](../backlog/drafts/draft-1%20-%20Plan-a-future-Rio-Negro-freshwater-roster-and-habitat.md) is a low-readiness, unready planning draft; it narrows future roster planning to a Rio Negro blackwater flooded-forest margin. Do not treat it as promoted work or as an existing freshwater species list.
- Conduct a thorough keyboard, focus, screen-reader, and reduced-motion accessibility audit and polish pass.
- Refine and verify the layout at the two target viewports in the [responsive verification scope](#responsive-verification-scope) (AQ-7).
- Finalize service mappings with the user.
- Keep future changes local-first. Root may commit and push reviewed milestones; the user handles deployment after reviewing the locally working result.
- Add explicit link hotspots to aquarium decor.
- Refine the main aquarium scene around the primary success criterion above (AQ-14).
- Add the configurable, read-only CPU-temperature heater thermometer, disk-space top-off reservoir, and network-rate pump indicator.

## Out of scope

- Service health monitoring or status checks.
