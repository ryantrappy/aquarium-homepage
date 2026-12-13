# Fish fin repairs and Yellow Tang selection

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-119, AQ-120
Owner: @root
Updated: 2026-12-11
Upstream: docs/requirements.md, docs/photorealism-budgets.md, AQ-115
Downstream: src/rendering/scene/aquarium.ts, src/rendering/modeling/fish_head_sculpt_common.py
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category** Evidence
> - **Status** Active
> - **Authority** Evidentiary
> - **Backlog Reference** AQ-119, AQ-120
> - **Summary** Root reviewed the exported fish in Cycles and compared both Yellow Tangs in the same laptop aquarium.

## Keep the current Yellow Tang

The rounded forehead, open mouth, tapered caudal peduncle and layered flank markings read more naturally on the current fish. The alternate has a pointed snout, a tall diamond outline and evenly spaced bands across the fins. The current rig also gives the paired pectoral fans separate translucent surfaces. The close view exposed a regular grid across the flank. Reducing the strength of the 256 px normal map retains the pigment and softens that grid.

| Current • JayNmeGaming / JayNme | Alternate • Aquarium project |
| --- | --- |
| ![Current profile](candidate-real-tang.jpg) | ![Alternate profile](fish-yellow-tang.jpg) |
| ![Current in the tank before shading changes](proof.jpg) | ![Alternate in the tank](alternate.jpg) |

| Measurement | candidate-real-tang.glb | fish-yellow-tang.glb |
| --- | ---: | ---: |
| Bytes | 1,538,224 | 1,320,464 |
| Triangles across all primitives | 8,716 | 17,226 |
| Primitives | 7 | 1 |
| Spine + pectoral joints | 6 + 2 | 5 + 2 |
| Base color / normal / ORM side in pixels | 1024 / 256 / 256 | 1024 / 1024 / 1024 |
| Estimated RGBA8 texture memory with mipmaps | 6 MiB | 16 MiB |
| Whole scene calls / submitted triangles | 114 / 4,027,606 | 96 / 4,053,136 |
| Synchronized frozen draw p50 / p95, ms | 65.4 / 87.2 | 69.9 / 93.0 |

The current body alone has 7,104 triangles. The complete count includes gill edges and fans. Both fit the 2 MiB file and 25,000 triangle limits. The current 1,011,972-byte color texture exceeds the 768 KiB individual texture cap for hero fish. Its existing proof asset sits outside the strict manifest. The alternate saves download bytes and draw calls but costs about 10 MiB more texture memory. Both passed 120 clip advances, pose restoration and Pause checks with `node scripts/verify-fish-clip-player.mjs`. The multi-mesh tang still lacks a continuous body clearance certificate.

[Raw comparison](comparison.json) uses the five example services on 7106dcd, Chrome on Apple M4, 1440×900 at DPR 1. Use `/?lookdev=1&seed=24301&time=0.25&preset=fish-macro&subject=google&labels=off`. The alternate run intercepted only the proof GLB and its swim-axis length (0.144610703 instead of 1.985423), keeping the same 1.04 world-unit length. Each frozen draw included one pixel readback after render, with 15 warmups and 50 timed draws. The runs measure the entire synchronized scene. They cannot establish normal frame rate or a speed advantage. Both snapshots had zero unresolved fish and zero failed scene assets. Chrome logged one unidentified 404 in the first run. The final interaction run had no HTTP failures.

[Original credit and derivative history](../../../src/rendering/proof/ASSET_NOTICES.md#oxidane---yellow-tang) cover the CC BY 4.0 source. The project later added normal and ORM maps. This pass adjusts runtime shading and leaves both tang GLBs intact.

| Final shading at 0.25 seconds | Final shading at 0.61 seconds |
| --- | --- |
| ![Early swim pose](selected.jpg) | ![Later swim pose](selected-second.jpg) |

## Lower fin and eye review

The [initial inventory](blender-inventory.json) covers all 88 tracked Blender sources at 7106dcd. Blender 5.2.3 opened each with automatic script execution disabled. It found 393 packed file-image entries across files, no missing linked libraries or active external image dependencies, and no unweighted vertices in the checked armature meshes. This checks file integrity. Matching the saved sources to their exported geometry requires separate checks.

The old margins still carried narrow hooks or detached points after smoothing. Each revised fin starts at a closed cross section of the intact root, inherits its skin weights and tapers to a rounded end. Correcting descending texture masks restores color and radial rays. The five models also use the fin texture throughout the articulated wrist. The cardinalfish keeps its dark pupil and a reflected highlight.

| Yellow watchman goby | Tailspot blenny |
| --- | --- |
| ![Goby](yellow-watchman-goby.jpg) | ![Blenny](tailspot-blenny.jpg) |
| **Royal gramma** | **Firefish** |
| ![Gramma](royal-gramma.jpg) | ![Firefish](firefish.jpg) |

![Banggai cardinalfish](banggai-cardinalfish.jpg)

Root reopened the five packed files and matched all 15 image payloads to disk, override and runtime GLBs. The four geometry tests failed on the previous exports and passed after repair. The seven focused suites passed 106 tests including scale, contract, turning, budgets, flex and lifecycle. The local tank moved all five example links, held them during Pause, opened Settings and listed five Services. Clicking the tang body opened the configured Google URL in a new tab with a local response intercept. No user configuration or remote service was changed.

## Remaining pectoral fins and swimming bounds

Six more species sampled body pigment at the base of the pectoral fin. Each had 60 vertices outside the membrane texture. After correcting the mapping, every indexed pectoral vertex on all 12 sculpted species falls inside the intended patch. On the six exports below, the GLB structure and all binary data outside the texture coordinates match 7106dcd byte for byte. Blender reopened the six sources with all 18 texture payloads matching the source images, overrides and runtime exports.

| Copperband butterflyfish | Flame angelfish | Lyretail anthias |
| --- | --- | --- |
| ![Copperband](copperband-butterflyfish.jpg) | ![Flame angelfish](flame-angelfish.jpg) | ![Anthias](lyretail-anthias.jpg) |
| **Mandarin dragonet** | **McCosker’s flasher wrasse** | **Six-line wrasse** |
| ![Dragonet](mandarin-dragonet.jpg) | ![Flasher wrasse](mccoskers-flasher-wrasse.jpg) | ![Six-line wrasse](six-line-wrasse.jpg) |

The [updated swimming measurements](../aq58/runtime-fish-envelopes.json) bound the animated bodies of 15 of 16 fish. The analysis checks both material draws when they share positions, skin weights, joints and a coordinate frame. The Yellow Tang uses several independent meshes and remains outside that calculation. These measurements alone cannot prove that a route clears the reef. The separate Blue Tang and clownfish route tests pass against the current files with unchanged clearance thresholds.
