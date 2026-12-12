# Reference match and homepage review

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.13, AQ-70.6, AQ-103, AQ-74, AQ-109
Owner: @root
Updated: 2026-12-11
Upstream: docs/photorealism-reference.md, docs/requirements.md
Downstream: src/rendering/scene/reef-fresh.ts, src/rendering/scene/aquarium.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category** Evidence
> - **Status** Active
> - **Authority** Evidentiary
> - **Backlog Reference** AQ-70.13, AQ-70.6, AQ-103, AQ-74, AQ-109
> - **Summary** Comparison with the upper aquarium panel of the [project guide](../../../more-realistic-reef-guide.png).

## What changed

| Before | After |
| --- | --- |
| ![Original reef with homepage camera](aligned1440.jpg) | ![Raised arch, lit sand and darker water](goal1440.jpg) |
| ![Original narrow layout](aligned402.jpg) | ![Updated narrow layout](goal402.jpg) |

The left staghorn tip moved from roughly 34% to 19% down the laptop frame. The target is about 12%. The arch opening begins near 61%, close to the 60% reference and up from 68%. The right shoulder remains lower than the left. The rendered tank has a narrower aspect ratio than the guide. The phone keeps the full arch and has proportionally more open water.

The rock rises above the same substrate. The carved eel tunnel retains its local shape. Navigation reads the same raised triangles as the renderer. The 18 coral roots have supporting rock under their centers in the standard asset pack. The clam uses the height of the sand at its own position. Each colony keeps its proportions. This is a visual arrangement. Exact adult sizes and spacing need separate review.

| Coral and rock | Substrate |
| --- | --- |
| ![Coral profile](goal1440coral.jpg) | ![Rock, clam-side opening and sand](goal1440sand.jpg) |

The original bright cyan shafts flattened depth and ended in a horizontal line under the surface. The shader now tapers them at that boundary. The rear wall reaches the waterline, and the glass highlight follows the sides and bottom. Shadow edges are softer, and larger pools of light cross the sand. The rock uses procedural fine detail, and branching corals have paler growing tips. These changes use existing geometry and textures without adding downloads.

## Reproduction and limits

Run the five example services locally in Chrome at DPR 1 using `/?lookdev=1&seed=24301&time=0.25&preset=full-scene&labels=off`. The before images use e26dd0e with the full-scene camera corrected to the homepage reset view. The camera stays front-on at (0, −0.45, 8), 39° vertical field of view. Both configurations resolved all five examples. Habitat changes can move fish even with the same seed. The stills hide link captions for comparison. The live page retains them.

The current guide has denser livestock and finer, more irregular coral silhouettes. Some low colonies still show their bases up close. The photos do not establish frame rate, species behavior or full reef clearance. The active homepage test moved all five links, held their positions under Pause, opened Settings and listed all five Services. A click on the Yellow Tang opened the configured URL in a new tab with the remote request intercepted locally.

## Blue Tang face and hit target

The eye has a separate bright reflection and dark pupil. The gill line sits behind the cheek and the jaw follows the body in both poses. The opening is subtle at the homepage scale. The phase tests cover the small gill and jaw displacements that are hard to judge from a still. Clicking the center of the fish in each second pose opened the Internet Archive example in a new tab. The browser intercepted both requests locally.

| 0.25 s | 0.61 s |
| --- | --- |
| ![Laptop eye and cheek](blue1440.jpg) | ![Laptop second pose](blue-later1440.jpg) |
| ![Phone eye and cheek](blue402.jpg) | ![Phone second pose](blue-later402.jpg) |

## Sand residents

A separate temporary configuration assigned one service to each species. The four models resolved on the sand at 1440×900. They are small at this scale. The close views show the snail and emerald crab at the left front, with the hermit and cleaner shrimp on the right. The test used the same seed and time as the overview and left the personal configuration untouched.

![Four residents at the sand edge](inverts.jpg)

| Banded trochus snail and emerald crab | Scarlet hermit and cleaner shrimp |
| --- | --- |
| ![Left residents](invert0.jpg) | ![Right residents](invert1.jpg) |
