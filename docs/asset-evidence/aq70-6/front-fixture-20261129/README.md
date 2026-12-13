# Reef LED fixture and front-facing fill

<!-- AGENT_DOC_METADATA
Category: Evidence / Visual Integration
Status: Active
Authority: Evidentiary
Backlog: AQ-70.6
Owner: @root
Updated: 2026-11-29
Upstream: docs/photorealism-rubric.md, docs/requirements.md
Downstream: src/rendering/scene/underwater-optics.ts, src/rendering/scene/aquarium.ts
-->

The tank now uses a broader fill from the front lip of the fixture. The 14,000 K white key retains its nominal 2.1 intensity and alignment with the caustic projection. The blue fill rises from 0.95 to 1.38, and the existing rim and hemisphere lights remain in the scene.

![Original fixture on the left and revised fixture on the right](final-comparison.jpg)

The matched overview and coral-macro scenes use seed 2026, 1.25 seconds and 1440×900 CSS pixels at DPR 1. Mean encoded luma increased from 52.84 to 56.13 on the sampled left rock face and from 43.93 to 47.28 on the right. The left orange coral sample gained 3.71 levels, foreground sand gained 2.75, and the moray cave sample gained 2.43. The cave remains distinguishable from the surrounding rock and sand. The default and diagnostic scenes each resolved 12 inhabitants with no failed assets or captured browser warnings or errors.

The white-only diagnostic uses `whiteKelvin=20000&whiteShare=1&fixtureOutput=2.1`. The resolved blue-channel intensity drives both the blue light and the mask-driven coral actinic response. A controller test confirms that an all-white setting gives zero blue fill and zero actinic mask strength on the mounted coral assemblies. Kelvin selects interpolated scene color swatches.

[Default fixture and white-only coral crops](white-only.jpg)

This iteration covers the laptop fixture and look-dev color controls. The broader rubric review and runtime budget criteria are open.
