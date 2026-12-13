# Rubble at the foundation feet

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.12
Owner: @root
Updated: 2026-11-27
Upstream: AQ-70.12, docs/photorealism-reference.md
Downstream: src/rendering/scene/reef-nsa.ts, src/rendering/scene/aragonite-sand.test.ts, src/rendering/scene/reef-mesh-navigation.test.ts
-->

> [!NOTE]
> This review covers the sand slope, scatter and rubble clearance for AQ-70.12 criterion 3.

The wide layout moves four copies of the existing talus forward onto the two foundation feet. The clone material brings the atlas color closer to the surrounding carbonate. A matched 1440×900 DPR 1 comparison with seed 2026 and time 1.25 seconds shows the stones emerging at the sand line on both islands. The center foreground sample at (681, 735)–(801, 800) is pixel-identical. [Before above and after below](comparison.jpg) · [Full reef](overview.jpg).

The exact-asset test uses the mounted foundation transforms and the saved talus export. Four frontal rock intersections fall inside the corresponding apron's depth span at the foot. Every talus cluster crosses its local substrate height and lies below the swimming floor. The four revised apron tops range from −2.58 to −2.48 scene metres against a swimming floor at −2.25 m. The talus bounds clear the left cave probe, the moray head region and the overview sightline to the head.

The current sand tests verify the back-rising slope, 96 rubble instances, 64 shell instances and 48 coralline chips. Their transformed bounds stay below swimming water in both layouts. The scatter raycast checks and the live desktop moray click passed. The pointer click opened the inspect card and launched the example service in a new tab. [Cave-side inspection](moray-inspect.jpg).

Criterion 3 is verified. The separate substrate-art and texture and budget criteria remain open.
