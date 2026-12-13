# Clownfish approach to the mounted anemone

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-82
Owner: @root
Updated: 2026-11-29
Upstream: AQ-82, docs/habitat-navigation-core-contract.md
Downstream: src/rendering/scene/motion.ts, src/rendering/scene/reef-mesh-navigation.test.ts
-->

> [!NOTE]
> This evidence covers a service-bound clownfish in the current default laptop reef.

The normal service spawn puts the clownfish roughly four scene units from the left crown. In the original live controller trace, the route switched to the right crown at 2.25 active seconds, returned to the left at 6.50 and switched twice more by 16 seconds. The first switch straddled the idle transition. The default reef has two mounted hosts, and each new navigation generation could change the ordering.

The controller now follows the current host approach through idle and swim while its installed destination still matches a compatible anchor in the assembled reef. Startle and urgent transitions still use their existing replan rules. In the revised live trace, the fish kept the left destination, settled by the 17.75-second sample, and stayed within 0.262 scene units of that host through 31.25 seconds. The settled samples include idle and swim with 0.063 units of vertical bob. [Sampled route and pose data](observations.json).

The full current-reef fixture reproduces the turn toward the opposite host at frame 131 before the change. With the fix it verifies 40 seconds from the configured spawn search at the runtime simulation step, including both approach states and a settled six-second bob. Every movement segment clears the exact assembled rock and coral query at the current 0.04-unit probe radius. The existing arch perch fixture remains active.

At 1440×900 DPR 1 the clownfish overlaps the visible left tentacle crown. After Pause settled the pose, a pointer click on the rendered body at (443, 335) opened the inspect card and exposed the configured example service link. There were no captured warnings or errors. The trace used temporary observational instrumentation removed before final tests. [Hosted fish](hosted.jpg) · [Inspect card](service-card.jpg).

Full animated-body contact and broader coral interaction acceptance remain open under AQ-82.
