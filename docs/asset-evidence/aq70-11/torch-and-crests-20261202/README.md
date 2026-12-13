# First coral model revisions, December 2

<!-- AGENT_DOC_METADATA
Category: Evidence
Status: Active
Authority: Evidentiary
Backlog: AQ-70.11
Owner: @root
Updated: 2026-12-02
Upstream: docs/coral-blender-modeling-plan.md, docs/more-realistic-reef-guide.png
Downstream: src/rendering/assets/corals/custom-colonies/manifest.json
-->

> **Agent Context & Authority**
>
> Root’s local visual and technical review of three installed exports.

AQ-70.11. Root reviewed the packed Blender models in neutral light and the candidate exports on their original mounts in the default aquarium. This checkpoint accepts three morphology revisions. The [modeling plan](../../../coral-blender-modeling-plan.md) continues with the left Montipora shelf.

![Original and revised Blender models in neutral light](coral-models.jpg)

| Default mount | Visible change | Triangles before → installed | Installed bytes |
|---|---|---:|---:|
| Left flowing torch, `socket_lps_mid_01` | Five unequal heads overlap the fluted cups. The outside shafts arc over the ledge, and pale tips separate the olive and amber tissue under tank lighting. | 27,870 → 28,376 | 1,446,588 |
| Left antler, `socket_sps_crest_01` | Thick lower forks carry fine young side branches. The tips have recessed openings. Gaps between the main limbs remain visible through the crown. | 28,099 → 26,572 | 2,136,940 |
| Right table Acropora, `socket_sps_crest_04` | The canopy has a longer leading lobe, a shorter branching base and a broken line of upturned branchlets. Neighboring colonies obscure most of the table in the full tank. | 24,821 → 25,223 | 2,444,660 |

The front and three-quarter clay comparisons show the silhouette and support under the same studio light. Each sheet reads original on the left and revised on the right. The rows follow the table above. [Front clay](clay-front.jpg) · [Three-quarter clay](clay-three-quarter.jpg)

## Tank comparison

The comparison used the local default homepage, the December lighting, 1440 × 900 CSS pixels at DPR 1, seed 24301, fixed time 7 s, labels off and 29 inhabitants. The original assets came from the project at `4442cb3`. The isolated browser trial substituted just the candidate GLB responses. Root reviewed those candidates before installing them. A fresh load of the regular asset URLs then returned all three candidate hashes, with zero failed or pending assets. The snapshots include the three GLB hashes, camera preset and timing samples. The dev server supplied no build-commit field. [Original overview](before-full-scene.jpg) · [Installed overview](installed-full-scene.jpg) · [Original macro](before-coral-macro.jpg) · [Installed macro](installed-coral-macro.jpg)

At the overview pose, renderer draw calls stayed at 641. Submitted triangles went from 10,410,681 to 10,407,586. Frozen render-call CPU time over 32 samples went from 2.50 to 3.10 ms median and 2.65 to 3.73 ms p95. Browser frame interval p95 was 150.0 ms before and 166.7 ms installed. This headless run exceeded the frame-time target in both cases. [Original measurements](before.json) · [Isolated trial](candidate.json) · [Installed measurements](installed.json)

On the ordinary homepage a torch-area crop changed between two frames in normal motion, repeated exactly on Pause, changed again on Resume and repeated exactly under the browser’s reduced-motion preference. The export/assembly tests exercise displacement on individual crown and skeleton vertices. [Crop hashes and bounds](motion.json)

## Source and verification

All three packed native files reopened in Blender 5.2.3. The mesh validation check requested no repairs. The project generators, raw overrides, installed GLBs, inspection files, original maps and manifest entries accompany the revision. The installed GLB and inspection bytes matched their isolated candidates. Each colony has at most six embedded maps. The largest map is 512 px and 404,069 bytes. No external artwork was imported.

The production build completed in the isolated source copy. The installed coral asset, sync, material, assembly, mesh navigation, lifecycle and budget suites ran 269 checks. 267 passed. Two existing Pocillopora checks failed on the local candidate’s source hash and native compression. All three revised colonies passed their source, packaging and assembly cases. The navigation checks cover the existing cave and host fixtures. Full animated-body clearance, whole-reef photographic acceptance and sustained performance remain open.
