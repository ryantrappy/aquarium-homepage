# Overhead LED lighting on WebGPU

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.6.1, AQ-70.6.2
Owner: @root
Updated: 2026-12-13
Upstream: docs/requirements.md, docs/rendering.md
Downstream: src/rendering/scene/webgpu-fixture.ts, src/rendering/scene/webgpu-led-reflection.ts, src/rendering/scene/webgpu-lighting.ts
-->

> [!NOTE]
> **Agent Context & Authority**
> - **Category**: Evidence
> - **Status**: Active
> - **Authority**: Local visual and browser checks. Backlog controls acceptance.
> - **Summary**: Matched WebGPU views of the overhead lighting, with a separate check that WebGL kept its previous appearance.

![WebGPU before and after with full-resolution center waterline details](comparison.png)

## Reading the comparison

The left side uses the WebGPU build merged into main at `8f31812`. The right side uses the same five service fish, camera and paused pose. Chrome 158 on Apple M4 rendered Max at 1440 × 900 CSS pixels and 2× device scale. Both production captures use reduced motion and hide the controls for the comparison. The lower row shows the original pixels of the center waterline.

The second and third reference photos show pale sand, dark water behind the colonies and much stronger light on upper branches than under the rock. The first shows three distinct sources. The scene uses three blue-white panels and keeps the view inside the tank. At this angle the water naturally mirrors the reef. A generated reflection suggests the fixtures above it, distorted by the moving surface. The panels are a visual approximation. No room geometry, external textures or source photos were added.

## Measurements

Mean luma uses the displayed 8-bit sRGB channels weighted by 0.2126, 0.7152 and 0.0722. Coordinates are CSS pixels from the top left. These values describe the screenshots and do not measure physical light output.

| Region | Left, top | Width × height | Main | Updated |
|---|---|---|---:|---:|
| Full frame | 0, 0 | 1440 × 900 | 83 | 50 |
| Open water right of the tang | 840, 189 | 148 × 130 | 77 | 15 |
| Under the arch | 665, 555 | 122 × 90 | 41 | 5 |
| Front sand | 622, 793 | 211 × 70 | 177 | 165 |
| Surface | 40, 0 | 1180 × 85 | 90 | 64 |

The surface has fewer broad bright areas. The fraction above luma 180 rose from 0.49% to 5.47% as highlights concentrated in the three panels.

## Browser checks

- Max reported `data-renderer="webgpu"`. The center reflection changed during playback. Paused captures matched byte for byte, including a separate waterline crop. Resume restored motion. Reduced motion stayed still. Both Services and Settings opened.
- Zoom moved the panels out of the frame with the surface. Reset returned the camera to its original framing. A Standard repeat recovered the same service-link position and had a mean absolute channel difference of 2.03 out of 255 between paused overview captures before and after zoom.
- A simulated device loss on Standard switched to WebGL with all five links. The browser recorded one creation and one destruction of the 256 × 192 LED texture. There were no browser errors.
- The final WebGL Max capture against the merged baseline differed at 47 of 5,184,000 pixels. The largest channel delta was 10 of 255. The original fallback shaders, water material and optics defaults remain in effect.
